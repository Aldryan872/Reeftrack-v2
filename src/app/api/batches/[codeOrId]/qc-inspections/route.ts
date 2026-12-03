import { NextRequest, NextResponse } from 'next/server';
import { requireApiSession } from '@/lib/rbac';
import { prisma } from '@/lib/prisma';
import { qcInspectionSchema } from '@/lib/validation/schemas';
import { QC_ELIGIBLE_STATUSES, safeDecodeUriComponent } from '@/lib/batch-state';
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
    const parsed = qcInspectionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid QC inspection data' },
        { status: 400 }
      );
    }

    const isFaculty = auth.user.role === 'FACULTY_RESEARCHER';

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

      if (!QC_ELIGIBLE_STATUSES.has(batch.status)) {
        return {
          error: `Batch ${batch.batchCode} cannot undergo QC inspection in status ${batch.status}. Batch must be in CURING, QC_INSPECTION, or QC_FAILED.`,
          status: 400 as const,
        };
      }

      const inspection = await tx.qualityInspection.create({
        data: {
          batchId: batch.id,
          revisionNumber: batch.activeRevisionNumber,
          result: parsed.data.result,
          surfaceIntegrity: parsed.data.surfaceIntegrity.trim(),
          structuralNotes: parsed.data.structuralNotes.trim(),
          validationStatus: isFaculty ? 'VALIDATED' : 'PENDING_REVIEW',
          inspectedById: auth.user.id,
          validatedById: isFaculty ? auth.user.id : null,
          validatedAt: isFaculty ? new Date() : null,
        },
        include: {
          inspectedBy: { select: { fullName: true, role: true } },
          validatedBy: { select: { fullName: true } },
        },
      });

      const nextStatus =
        parsed.data.result === 'FAILED'
          ? 'QC_FAILED'
          : isFaculty
            ? 'VALIDATED_READY'
            : 'QC_INSPECTION';

      const updatedBatch = await tx.batch.update({
        where: { id: batch.id },
        data: {
          status: nextStatus,
          validatedById:
            isFaculty && parsed.data.result === 'PASSED'
              ? auth.user.id
              : batch.validatedById,
          validatedAt:
            isFaculty && parsed.data.result === 'PASSED'
              ? new Date()
              : batch.validatedAt,
        },
      });

      return { inspection, batch: updatedBatch, status: 201 as const };
    });

    if ('error' in txResult) {
      return NextResponse.json({ error: txResult.error }, { status: txResult.status });
    }

    await recordActivity({
      userId: auth.user.id,
      action: parsed.data.result === 'PASSED' ? 'QC_PASSED' : 'QC_FAILED',
      category: 'CATALOG',
      entityType: 'Batch',
      entityId: txResult.batch.id,
      summary: `Recorded QC ${parsed.data.result} on ${txResult.batch.batchCode} Rev ${txResult.batch.activeRevisionNumber}${!isFaculty && parsed.data.result === 'PASSED' ? ' (awaiting Faculty sign-off)' : ''}.`,
      ipAddress: getClientIp(req),
    });

    return NextResponse.json(
      { inspection: txResult.inspection, batch: txResult.batch },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof SyntaxError) {
      return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
    }
    console.error('QC inspection error:', err);
    return NextResponse.json({ error: 'Unable to record QC inspection.' }, { status: 500 });
  }
}
