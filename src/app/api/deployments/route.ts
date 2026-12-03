import { NextRequest, NextResponse } from 'next/server';
import type { BatchStatus } from '@prisma/client';
import { BFAR_VISIBLE_STATUSES, requireApiSession } from '@/lib/rbac';
import { prisma } from '@/lib/prisma';
import { createDeploymentSchema } from '@/lib/validation/schemas';
import { DEPLOYABLE_STATUSES } from '@/lib/batch-state';
import { getClientIp } from '@/lib/auth';
import { recordActivity } from '@/lib/audit';

export async function GET() {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;

  const isBfar = auth.user.role === 'BFAR_LGU_OFFICIAL';

  const deployments = await prisma.deployment.findMany({
    where: isBfar ? { batch: { status: { in: BFAR_VISIBLE_STATUSES } } } : undefined,
    orderBy: { deploymentDate: 'desc' },
    include: {
      batch: {
        select: {
          id: true,
          batchCode: true,
          title: true,
          profileKey: true,
          status: true,
          latestMixScore: true,
          latestSuitability: true,
          mixSummaryText: true,
          totalUnits: true,
          deployedUnits: true,
        },
      },
      recordedBy: { select: { fullName: true, role: true } },
      monitoringLogs: {
        where: isBfar ? { validationStatus: 'VALIDATED' } : undefined,
        orderBy: { monitoringDate: 'desc' },
        include: {
          attachments: true,
          recordedBy: { select: { fullName: true } },
          validatedBy: { select: { fullName: true } },
        },
      },
      regulatoryAudits: {
        orderBy: { createdAt: 'desc' },
        include: { auditor: { select: { fullName: true, organization: true } } },
      },
    },
  });

  return NextResponse.json({ deployments });
}

export async function POST(req: NextRequest) {
  const auth = await requireApiSession(['FACULTY_RESEARCHER', 'STUDENT_TECHNICIAN']);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const parsed = createDeploymentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid deployment payload' },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const batch = await tx.batch.findFirst({
        where: {
          OR: [{ id: parsed.data.batchId }, { batchCode: parsed.data.batchId }],
        },
      });
      if (!batch) {
        return { error: 'Production batch not found.', status: 404 as const };
      }

      if (!DEPLOYABLE_STATUSES.has(batch.status)) {
        return {
          error: `Batch ${batch.batchCode} must pass Faculty QC validation (status VALIDATED_READY or PARTIALLY_DEPLOYED) before seabed deployment. Current status: ${batch.status}.`,
          status: 400 as const,
        };
      }

      const remaining = batch.totalUnits - batch.deployedUnits;
      if (parsed.data.unitsDeployed > remaining) {
        return {
          error: `Cannot deploy ${parsed.data.unitsDeployed} units — only ${remaining} undeployed reef unit(s) remain in batch ${batch.batchCode}.`,
          status: 400 as const,
        };
      }

      const newDeployedUnits = batch.deployedUnits + parsed.data.unitsDeployed;
      const newStatus: BatchStatus =
        newDeployedUnits >= batch.totalUnits
          ? 'FULLY_DEPLOYED'
          : 'PARTIALLY_DEPLOYED';

      const guardUpdate = await tx.batch.updateMany({
        where: { id: batch.id, deployedUnits: batch.deployedUnits },
        data: {
          deployedUnits: newDeployedUnits,
          status: newStatus,
        },
      });

      if (guardUpdate.count !== 1) {
        throw new Error('CONCURRENT_DEPLOYMENT_CONFLICT');
      }

      const updatedBatch = await tx.batch.findUniqueOrThrow({ where: { id: batch.id } });

      const deployment = await tx.deployment.create({
        data: {
          batchId: batch.id,
          siteName: parsed.data.siteName.trim(),
          municipality: parsed.data.municipality.trim(),
          latitude: parsed.data.latitude,
          longitude: parsed.data.longitude,
          gpsAccuracyMeters: parsed.data.gpsAccuracyMeters ?? null,
          waterDepthMeters: parsed.data.waterDepthMeters ?? null,
          unitsDeployed: parsed.data.unitsDeployed,
          reefUnitCodeRange: parsed.data.reefUnitCodeRange?.trim() || null,
          deploymentDate: new Date(parsed.data.deploymentDate),
          notes: parsed.data.notes?.trim() || null,
          recordedById: auth.user.id,
          validatedById:
            auth.user.role === 'FACULTY_RESEARCHER' ? auth.user.id : null,
        },
        include: { batch: true },
      });

      return { deployment, batch: updatedBatch, status: 201 as const };
    });

    if ('error' in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    await recordActivity({
      userId: auth.user.id,
      action: 'DEPLOYMENT_RECORDED',
      category: 'CATALOG',
      entityType: 'Deployment',
      entityId: result.deployment.id,
      summary: `Deployed ${result.deployment.unitsDeployed} unit(s) of ${result.batch.batchCode} at ${result.deployment.siteName} (${result.deployment.latitude.toFixed(4)}, ${result.deployment.longitude.toFixed(4)}).`,
      ipAddress: getClientIp(req),
    });

    return NextResponse.json(
      { deployment: result.deployment, batch: result.batch },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof Error && err.message === 'CONCURRENT_DEPLOYMENT_CONFLICT') {
      return NextResponse.json(
        { error: 'Another deployment updated this batch simultaneously. Please refresh and retry.' },
        { status: 409 }
      );
    }
    if (err instanceof SyntaxError) {
      return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
    }
    console.error('Create deployment error:', err);
    return NextResponse.json(
      { error: 'Unable to record GPS deployment.' },
      { status: 500 }
    );
  }
}
