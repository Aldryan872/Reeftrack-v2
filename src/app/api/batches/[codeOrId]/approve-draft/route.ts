import { NextRequest, NextResponse } from 'next/server';
import { requireApiSession } from '@/lib/rbac';
import { prisma } from '@/lib/prisma';
import { approveDraftSchema } from '@/lib/validation/schemas';
import { safeDecodeUriComponent } from '@/lib/batch-state';
import { getClientIp } from '@/lib/auth';
import { recordActivity } from '@/lib/audit';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ codeOrId: string }> }
) {
  const auth = await requireApiSession(['FACULTY_RESEARCHER']);
  if (!auth.ok) return auth.response;

  try {
    const { codeOrId } = await context.params;
    const normalized = safeDecodeUriComponent(codeOrId);
    if (!normalized) {
      return NextResponse.json({ error: 'Invalid batch code parameter.' }, { status: 400 });
    }

    const body = await req.json();
    const parsed = approveDraftSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Decision must be APPROVE or REQUEST_REVISION.' },
        { status: 400 }
      );
    }

    const { decision } = parsed.data;
    const note = parsed.data.note.trim();

    const batch = await prisma.batch.findFirst({
      where: {
        OR: [
          { id: normalized },
          { batchCode: { equals: normalized, mode: 'insensitive' } },
        ],
      },
    });
    if (!batch) {
      return NextResponse.json({ error: 'Batch not found.' }, { status: 404 });
    }

    if (
      batch.status !== 'DRAFT_PENDING_REVIEW' &&
      batch.status !== 'REVISION_REQUIRED'
    ) {
      return NextResponse.json(
        { error: `Batch ${batch.batchCode} is already in ${batch.status} stage.` },
        { status: 400 }
      );
    }

    const nextStatus = decision === 'APPROVE' ? 'CURING' : 'REVISION_REQUIRED';

    const updated = await prisma.batch.update({
      where: { id: batch.id },
      data: {
        status: nextStatus,
        validatedById: decision === 'APPROVE' ? auth.user.id : null,
        validatedAt: decision === 'APPROVE' ? new Date() : null,
        notes: note
          ? `${batch.notes ? `${batch.notes}\n` : ''}[Faculty Review] ${note}`
          : batch.notes,
        curingLogs:
          decision === 'APPROVE'
            ? {
                create: {
                  stage: 'MIXING',
                  dayNumber: 0,
                  moistureOrTempNotes:
                    note || 'Draft validated by Faculty Researcher; batch cleared for curing bay.',
                  recordedById: auth.user.id,
                },
              }
            : undefined,
      },
    });

    await recordActivity({
      userId: auth.user.id,
      action: decision === 'APPROVE' ? 'BATCH_DRAFT_APPROVED' : 'BATCH_REVISION_REQUESTED',
      category: 'CATALOG',
      entityType: 'Batch',
      entityId: updated.id,
      summary:
        decision === 'APPROVE'
          ? `Approved Technician draft ${updated.batchCode}; transitioned to CURING.`
          : `Returned draft ${updated.batchCode} for mixture revision.`,
      ipAddress: getClientIp(req),
    });

    return NextResponse.json({ batch: updated });
  } catch (err) {
    if (err instanceof SyntaxError) {
      return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
    }
    console.error('Approve draft error:', err);
    return NextResponse.json({ error: 'Unable to review batch draft.' }, { status: 500 });
  }
}
