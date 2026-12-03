import { NextRequest, NextResponse } from 'next/server';
import { requireApiSession } from '@/lib/rbac';
import { prisma } from '@/lib/prisma';
import { curingLogSchema } from '@/lib/validation/schemas';
import {
  safeDecodeUriComponent,
  TERMINAL_OR_DEPLOYED_STATUSES,
} from '@/lib/batch-state';
import { getClientIp } from '@/lib/auth';
import { recordActivity } from '@/lib/audit';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ codeOrId: string }> }
) {
  const auth = await requireApiSession(['FACULTY_RESEARCHER', 'STUDENT_TECHNICIAN']);
  if (!auth.ok) return auth.response;

  try {
    const { codeOrId } = await context.params;
    const normalized = safeDecodeUriComponent(codeOrId);
    if (!normalized) {
      return NextResponse.json({ error: 'Invalid batch code parameter.' }, { status: 400 });
    }

    const body = await req.json();
    const parsed = curingLogSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid curing log payload' },
        { status: 400 }
      );
    }

    const txResult = await prisma.$transaction(async (tx) => {
      const batch = await tx.batch.findFirst({
        where: {
          OR: [
            { id: normalized },
            { batchCode: { equals: normalized, mode: 'insensitive' } },
          ],
        },
      });
      if (!batch) {
        return { error: 'Batch not found.', status: 404 as const };
      }

      if (TERMINAL_OR_DEPLOYED_STATUSES.has(batch.status)) {
        return {
          error: `Cannot log curing milestones on a deployed or archived batch (current status: ${batch.status}).`,
          status: 400 as const,
        };
      }

      if (parsed.data.markReadyForQc && batch.status !== 'CURING') {
        return {
          error: `Batch ${batch.batchCode} must be approved by a Faculty Researcher into CURING before advancing to QC_INSPECTION (current status: ${batch.status}).`,
          status: 400 as const,
        };
      }

      const log = await tx.curingLog.create({
        data: {
          batchId: batch.id,
          stage: parsed.data.stage,
          dayNumber: parsed.data.dayNumber,
          moistureOrTempNotes: parsed.data.moistureOrTempNotes.trim(),
          recordedById: auth.user.id,
        },
        include: { recordedBy: { select: { fullName: true, role: true } } },
      });

      let updatedStatus = batch.status;
      if (parsed.data.markReadyForQc && batch.status === 'CURING') {
        updatedStatus = 'QC_INSPECTION';
        await tx.batch.update({
          where: { id: batch.id },
          data: { status: 'QC_INSPECTION' },
        });
      }

      return { batch, log, updatedStatus, status: 201 as const };
    });

    if ('error' in txResult) {
      return NextResponse.json({ error: txResult.error }, { status: txResult.status });
    }

    await recordActivity({
      userId: auth.user.id,
      action: 'CURING_LOG_RECORDED',
      category: 'CATALOG',
      entityType: 'Batch',
      entityId: txResult.batch.id,
      summary: `Logged ${parsed.data.stage} (Day ${parsed.data.dayNumber}) on ${txResult.batch.batchCode}${parsed.data.markReadyForQc ? ' and queued for QC Inspection' : ''}.`,
      ipAddress: getClientIp(req),
    });

    return NextResponse.json(
      { curingLog: txResult.log, batchStatus: txResult.updatedStatus },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof SyntaxError) {
      return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
    }
    console.error('Curing log error:', err);
    return NextResponse.json({ error: 'Unable to save curing log.' }, { status: 500 });
  }
}
