import { NextRequest, NextResponse } from 'next/server';
import type { BatchStatus, BrickDispatchType } from '@prisma/client';
import { requireApiSession } from '@/lib/rbac';
import { prisma } from '@/lib/prisma';
import { brickDispatchTypeSchema, createDispatchSchema } from '@/lib/validation/schemas';
import { DEPLOYABLE_STATUSES } from '@/lib/batch-state';
import { formatUtcDateIso, normalizeUtcDate } from '@/lib/acrpf/ledgerMath';
import { recordActivity } from '@/lib/audit';
import { getClientIp } from '@/lib/auth';

export async function GET(req: NextRequest) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const rawType = searchParams.get('type');
  let typeFilter: BrickDispatchType | undefined;
  if (rawType) {
    const parsedType = brickDispatchTypeSchema.safeParse(rawType);
    if (!parsedType.success) {
      return NextResponse.json({ error: 'Invalid dispatch type filter.' }, { status: 400 });
    }
    typeFilter = parsedType.data;
  }

  const dispatches = await prisma.brickDispatch.findMany({
    where: typeFilter ? { dispatchType: typeFilter } : undefined,
    orderBy: [{ dispatchDate: 'desc' }, { createdAt: 'desc' }],
    include: {
      batch: {
        select: {
          id: true,
          batchCode: true,
          title: true,
          kilnType: true,
        },
      },
      deployment: {
        select: {
          id: true,
          siteName: true,
          municipality: true,
          latitude: true,
          longitude: true,
        },
      },
      recordedBy: { select: { id: true, fullName: true } },
    },
  });

  const totalsByType: Record<string, { count: number; quantityOut: number; returned: number; broken: number }> = {};
  for (const d of dispatches) {
    const bucket = totalsByType[d.dispatchType] || {
      count: 0,
      quantityOut: 0,
      returned: 0,
      broken: 0,
    };
    bucket.count += 1;
    bucket.quantityOut += d.quantityOut;
    bucket.returned += d.quantityReturned;
    bucket.broken += d.damagedOnReturn;
    totalsByType[d.dispatchType] = bucket;
  }

  return NextResponse.json({
    dispatches,
    summary: {
      totalDispatches: dispatches.length,
      totalBricksOut: dispatches.reduce((s, d) => s + d.quantityOut, 0),
      totalSikaUsed: dispatches.reduce((s, d) => s + d.sikaPreFilledUsed, 0),
      totalReturned: dispatches.reduce((s, d) => s + d.quantityReturned, 0),
      totalDamagedOnReturn: dispatches.reduce((s, d) => s + d.damagedOnReturn, 0),
      totalsByType,
    },
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireApiSession(['FACULTY_RESEARCHER', 'STUDENT_TECHNICIAN']);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const parsed = createDispatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid dispatch payload' },
        { status: 400 }
      );
    }

    const dispatchDate = normalizeUtcDate(parsed.data.dispatchDate);

    const txResult = await prisma.$transaction(async (tx) => {
      let deploymentId: string | null = parsed.data.deploymentId || null;

      // Place a linked Pujada Bay GIS pin when deploying a tracked QR Batch with GPS coordinates
      if (
        !deploymentId &&
        parsed.data.dispatchType === 'PUJADA_DEPLOYMENT' &&
        parsed.data.batchId &&
        parsed.data.latitude != null &&
        parsed.data.longitude != null
      ) {
        const batch = await tx.batch.findFirst({
          where: {
            OR: [{ id: parsed.data.batchId }, { batchCode: parsed.data.batchId }],
          },
        });
        if (!batch) {
          return { error: 'Linked production batch not found.', status: 404 as const };
        }
        if (!DEPLOYABLE_STATUSES.has(batch.status)) {
          return {
            error: `Batch ${batch.batchCode} must pass Faculty QC validation (VALIDATED_READY or PARTIALLY_DEPLOYED) before seabed deployment. Current status: ${batch.status}.`,
            status: 400 as const,
          };
        }

        const remaining = batch.totalUnits - batch.deployedUnits;
        if (parsed.data.quantityOut > remaining) {
          return {
            error: `Cannot deploy ${parsed.data.quantityOut} units — only ${remaining} undeployed reef unit(s) remain in batch ${batch.batchCode}.`,
            status: 400 as const,
          };
        }

        const dep = await tx.deployment.create({
          data: {
            batchId: batch.id,
            siteName: parsed.data.destinationName.trim(),
            municipality: 'City of Mati',
            latitude: parsed.data.latitude,
            longitude: parsed.data.longitude,
            waterDepthMeters: parsed.data.waterDepthMeters ?? null,
            unitsDeployed: parsed.data.quantityOut,
            deploymentDate: dispatchDate,
            notes: parsed.data.remarks?.trim() || null,
            recordedById: auth.user.id,
            validatedById: auth.user.role === 'FACULTY_RESEARCHER' ? auth.user.id : null,
          },
        });
        deploymentId = dep.id;

        const nextDeployed = batch.deployedUnits + parsed.data.quantityOut;
        const nextStatus: BatchStatus =
          nextDeployed >= batch.totalUnits ? 'FULLY_DEPLOYED' : 'PARTIALLY_DEPLOYED';

        const updatedBatch = await tx.batch.updateMany({
          where: { id: batch.id, deployedUnits: batch.deployedUnits },
          data: {
            deployedUnits: nextDeployed,
            status: nextStatus,
          },
        });
        if (updatedBatch.count !== 1) {
          throw new Error('CONCURRENT_DISPATCH_CONFLICT');
        }
      }

      const dispatch = await tx.brickDispatch.create({
        data: {
          dispatchDate,
          dispatchType: parsed.data.dispatchType,
          destinationName: parsed.data.destinationName.trim(),
          recipientName: parsed.data.recipientName?.trim() || null,
          quantityOut: parsed.data.quantityOut,
          sikaPreFilledUsed: parsed.data.sikaPreFilledUsed,
          remarks: parsed.data.remarks?.trim() || null,
          batchId: parsed.data.batchId || null,
          deploymentId,
          recordedById: auth.user.id,
        },
        include: {
          batch: { select: { id: true, batchCode: true, title: true } },
          deployment: { select: { id: true, siteName: true, latitude: true, longitude: true } },
        },
      });

      return { dispatch, status: 201 as const };
    });

    if ('error' in txResult) {
      return NextResponse.json({ error: txResult.error }, { status: txResult.status });
    }

    await recordActivity({
      userId: auth.user.id,
      action: 'BRICK_DISPATCH_RECORDED',
      category: 'OPERATIONS',
      entityType: 'BrickDispatch',
      entityId: txResult.dispatch.id,
      summary: `Dispatched ${parsed.data.quantityOut} bricks (${parsed.data.dispatchType}) to ${parsed.data.destinationName} on ${formatUtcDateIso(dispatchDate)}.`,
      metadata: { dispatchType: parsed.data.dispatchType, quantityOut: parsed.data.quantityOut },
      ipAddress: getClientIp(req),
    });

    return NextResponse.json({ dispatch: txResult.dispatch }, { status: 201 });
  } catch (err) {
    if (err instanceof Error && err.message === 'CONCURRENT_DISPATCH_CONFLICT') {
      return NextResponse.json(
        { error: 'Concurrent batch deployment conflict detected. Please retry.' },
        { status: 409 }
      );
    }
    if (err instanceof SyntaxError) {
      return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
    }
    console.error('Create brick dispatch error:', err);
    return NextResponse.json({ error: 'Unable to record brick dispatch.' }, { status: 500 });
  }
}
