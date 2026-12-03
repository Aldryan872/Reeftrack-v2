import { NextRequest, NextResponse } from 'next/server';
import { requireApiSession } from '@/lib/rbac';
import { prisma } from '@/lib/prisma';
import { validateQcSchema } from '@/lib/validation/schemas';
import { TERMINAL_OR_DEPLOYED_STATUSES } from '@/lib/batch-state';
import { getClientIp } from '@/lib/auth';
import { recordActivity } from '@/lib/audit';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiSession(['FACULTY_RESEARCHER']);
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const body = await req.json().catch(() => ({}));
    const parsed = validateQcSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid QC validation decision.' }, { status: 400 });
    }

    const inspection = await prisma.qualityInspection.findUnique({
      where: { id },
      include: { batch: true },
    });
    if (!inspection) {
      return NextResponse.json({ error: 'Quality inspection record not found.' }, { status: 404 });
    }

    if (inspection.validationStatus === 'VALIDATED') {
      return NextResponse.json(
        { error: 'This quality inspection has already been validated by Faculty.' },
        { status: 409 }
      );
    }

    if (TERMINAL_OR_DEPLOYED_STATUSES.has(inspection.batch.status)) {
      return NextResponse.json(
        {
          error: `Cannot alter QC status on a deployed or archived batch (${inspection.batch.status}).`,
        },
        { status: 400 }
      );
    }

    const approved = parsed.data.decision === 'APPROVE';
    const finalResult = approved ? inspection.result : 'FAILED';
    const nextBatchStatus =
      finalResult === 'PASSED' ? 'VALIDATED_READY' : 'QC_FAILED';

    const [updatedInspection, updatedBatch] = await prisma.$transaction([
      prisma.qualityInspection.update({
        where: { id: inspection.id },
        data: {
          result: finalResult,
          validationStatus: 'VALIDATED',
          validatedById: auth.user.id,
          validatedAt: new Date(),
          structuralNotes: parsed.data.validationNote?.trim()
            ? `${inspection.structuralNotes}\n[Faculty Validation] ${parsed.data.validationNote.trim()}`
            : inspection.structuralNotes,
        },
      }),
      prisma.batch.update({
        where: { id: inspection.batchId },
        data: {
          status: nextBatchStatus,
          validatedById:
            finalResult === 'PASSED' ? auth.user.id : inspection.batch.validatedById,
          validatedAt:
            finalResult === 'PASSED' ? new Date() : inspection.batch.validatedAt,
        },
      }),
    ]);

    await recordActivity({
      userId: auth.user.id,
      action: 'QC_INSPECTION_VALIDATED',
      category: 'CATALOG',
      entityType: 'Batch',
      entityId: updatedBatch.id,
      summary: `Faculty validated Technician QC inspection on ${updatedBatch.batchCode} Rev v${inspection.revisionNumber} -> ${nextBatchStatus}.`,
      ipAddress: getClientIp(req),
    });

    return NextResponse.json({
      inspection: updatedInspection,
      batch: updatedBatch,
    });
  } catch (err) {
    console.error('Validate QC error:', err);
    return NextResponse.json({ error: 'Unable to validate QC inspection.' }, { status: 500 });
  }
}
