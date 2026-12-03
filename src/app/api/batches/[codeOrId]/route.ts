import { NextRequest, NextResponse } from 'next/server';
import type { BatchStatus } from '@prisma/client';
import { isBatchVisibleToRole, requireApiSession } from '@/lib/rbac';
import { prisma } from '@/lib/prisma';
import { editBatchSchema } from '@/lib/validation/schemas';
import { safeDecodeUriComponent } from '@/lib/batch-state';
import { getClientIp } from '@/lib/auth';
import { recordActivity } from '@/lib/audit';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ codeOrId: string }> }
) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;

  const { codeOrId } = await context.params;
  const normalized = safeDecodeUriComponent(codeOrId);
  if (!normalized) {
    return NextResponse.json({ error: 'Invalid batch code parameter.' }, { status: 400 });
  }

  const batch = await prisma.batch.findFirst({
    where: {
      OR: [
        { id: normalized },
        { batchCode: { equals: normalized, mode: 'insensitive' } },
      ],
    },
    include: {
      profile: true,
      createdBy: { select: { id: true, fullName: true, email: true, role: true } },
      validatedBy: { select: { id: true, fullName: true, email: true } },
      revisions: {
        orderBy: { revisionNumber: 'desc' },
        include: { createdBy: { select: { fullName: true, role: true } } },
      },
      curingLogs: {
        orderBy: { recordedAt: 'desc' },
        include: { recordedBy: { select: { fullName: true, role: true } } },
      },
      qcInspections: {
        orderBy: { inspectedAt: 'desc' },
        include: {
          inspectedBy: { select: { fullName: true, role: true } },
          validatedBy: { select: { fullName: true } },
        },
      },
      deployments: {
        orderBy: { deploymentDate: 'desc' },
        include: {
          recordedBy: { select: { fullName: true, role: true } },
          monitoringLogs: {
            where:
              auth.user.role === 'BFAR_LGU_OFFICIAL'
                ? { validationStatus: 'VALIDATED' }
                : undefined,
            orderBy: { monitoringDate: 'desc' },
            include: {
              recordedBy: { select: { fullName: true, role: true } },
              validatedBy: { select: { fullName: true } },
              attachments: true,
            },
          },
        },
      },
      regulatoryAudits: {
        orderBy: { createdAt: 'desc' },
        include: {
          auditor: { select: { fullName: true, organization: true } },
        },
      },
      _count: {
        select: { qrScanEvents: true },
      },
    },
  });

  if (!batch) {
    return NextResponse.json({ error: 'Production batch not found.' }, { status: 404 });
  }

  if (!isBatchVisibleToRole(batch.status, auth.user.role)) {
    return NextResponse.json(
      { error: 'This batch has not yet been validated for regulatory review.' },
      { status: 403 }
    );
  }

  return NextResponse.json({ batch });
}

export async function PATCH(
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
    const parsed = editBatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid batch edit payload' },
        { status: 400 }
      );
    }

    const batch = await prisma.batch.findFirst({
      where: {
        OR: [
          { id: normalized },
          { batchCode: { equals: normalized, mode: 'insensitive' } },
        ],
      },
    });
    if (!batch) {
      return NextResponse.json({ error: 'Production batch not found.' }, { status: 404 });
    }

    if (
      parsed.data.totalUnits !== undefined &&
      parsed.data.totalUnits < batch.deployedUnits
    ) {
      return NextResponse.json(
        {
          error: `Planned total units (${parsed.data.totalUnits}) cannot be lower than already-deployed units (${batch.deployedUnits}).`,
        },
        { status: 400 }
      );
    }

    const nextTotalUnits = parsed.data.totalUnits ?? batch.totalUnits;
    let nextStatus: BatchStatus = batch.status;
    if (parsed.data.archive) {
      nextStatus = 'ARCHIVED';
    } else if (
      parsed.data.totalUnits !== undefined &&
      (batch.status === 'PARTIALLY_DEPLOYED' || batch.status === 'FULLY_DEPLOYED')
    ) {
      nextStatus =
        batch.deployedUnits >= nextTotalUnits
          ? 'FULLY_DEPLOYED'
          : 'PARTIALLY_DEPLOYED';
    }

    const updated = await prisma.batch.update({
      where: { id: batch.id },
      data: {
        ...(parsed.data.title !== undefined ? { title: parsed.data.title.trim() } : {}),
        ...(parsed.data.totalUnits !== undefined ? { totalUnits: nextTotalUnits } : {}),
        ...(parsed.data.notes !== undefined
          ? { notes: parsed.data.notes.trim() || null }
          : {}),
        status: nextStatus,
      },
    });

    await recordActivity({
      userId: auth.user.id,
      action: parsed.data.archive ? 'BATCH_ARCHIVED' : 'BATCH_UPDATED',
      category: parsed.data.archive ? 'ARCHIVE' : 'CATALOG',
      entityType: 'Batch',
      entityId: updated.id,
      summary: parsed.data.archive
        ? `Archived production batch ${updated.batchCode}.`
        : `Updated batch ${updated.batchCode} metadata (title/units/notes).`,
      ipAddress: getClientIp(req),
    });

    return NextResponse.json({ batch: updated });
  } catch (err) {
    if (err instanceof SyntaxError) {
      return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
    }
    console.error('Update batch error:', err);
    return NextResponse.json({ error: 'Unable to update batch.' }, { status: 500 });
  }
}
