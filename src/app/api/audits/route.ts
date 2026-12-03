import { NextRequest, NextResponse } from 'next/server';
import { BFAR_VISIBLE_STATUSES, isBatchVisibleToRole, requireApiSession } from '@/lib/rbac';
import { prisma } from '@/lib/prisma';
import { createAuditSchema } from '@/lib/validation/schemas';
import { getClientIp } from '@/lib/auth';
import { recordActivity } from '@/lib/audit';

export async function GET() {
  const auth = await requireApiSession(['FACULTY_RESEARCHER', 'BFAR_LGU_OFFICIAL']);
  if (!auth.ok) return auth.response;

  const isBfar = auth.user.role === 'BFAR_LGU_OFFICIAL';
  const audits = await prisma.regulatoryAudit.findMany({
    where: isBfar
      ? {
          OR: [
            { batch: { status: { in: BFAR_VISIBLE_STATUSES } } },
            { deployment: { batch: { status: { in: BFAR_VISIBLE_STATUSES } } } },
          ],
        }
      : undefined,
    orderBy: { createdAt: 'desc' },
    include: {
      auditor: { select: { fullName: true, email: true, organization: true } },
      batch: {
        select: {
          id: true,
          batchCode: true,
          title: true,
          status: true,
          latestMixScore: true,
        },
      },
      deployment: {
        select: {
          id: true,
          siteName: true,
          municipality: true,
          latitude: true,
          longitude: true,
          unitsDeployed: true,
        },
      },
    },
  });

  return NextResponse.json({ audits });
}

export async function POST(req: NextRequest) {
  // Immutable compliance attestation — exclusively for BFAR / LGU Officials
  const auth = await requireApiSession(['BFAR_LGU_OFFICIAL']);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const parsed = createAuditSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid audit attestation' },
        { status: 400 }
      );
    }

    if (!parsed.data.batchId && !parsed.data.deploymentId) {
      return NextResponse.json(
        { error: 'Specify a batchId or deploymentId to attest.' },
        { status: 400 }
      );
    }

    if (parsed.data.batchId) {
      const targetBatch = await prisma.batch.findUnique({
        where: { id: parsed.data.batchId },
        select: { id: true, status: true },
      });
      if (!targetBatch) {
        return NextResponse.json({ error: 'Target batch not found.' }, { status: 404 });
      }
      if (!isBatchVisibleToRole(targetBatch.status, 'BFAR_LGU_OFFICIAL')) {
        return NextResponse.json(
          { error: 'Cannot attest an unvalidated or draft batch prior to Faculty QC clearance.' },
          { status: 403 }
        );
      }
    }

    if (parsed.data.deploymentId) {
      const targetDep = await prisma.deployment.findUnique({
        where: { id: parsed.data.deploymentId },
        select: { id: true, batch: { select: { status: true } } },
      });
      if (!targetDep) {
        return NextResponse.json({ error: 'Target deployment not found.' }, { status: 404 });
      }
      if (!isBatchVisibleToRole(targetDep.batch.status, 'BFAR_LGU_OFFICIAL')) {
        return NextResponse.json(
          { error: 'Cannot attest a deployment linked to an unvalidated batch.' },
          { status: 403 }
        );
      }
    }

    const audit = await prisma.regulatoryAudit.create({
      data: {
        batchId: parsed.data.batchId ?? null,
        deploymentId: parsed.data.deploymentId ?? null,
        auditorId: auth.user.id,
        attestationStatus: parsed.data.attestationStatus,
        remarks: parsed.data.remarks.trim(),
      },
      include: {
        auditor: { select: { fullName: true, organization: true } },
        batch: { select: { batchCode: true, title: true } },
        deployment: { select: { siteName: true } },
      },
    });

    await recordActivity({
      userId: auth.user.id,
      action: 'REGULATORY_ATTESTATION',
      category: 'ARCHIVE',
      entityType: 'RegulatoryAudit',
      entityId: audit.id,
      summary: `${auth.user.fullName} logged immutable compliance stamp (${audit.attestationStatus}) on ${audit.batch?.batchCode ?? audit.deployment?.siteName ?? 'record'}.`,
      ipAddress: getClientIp(req),
    });

    return NextResponse.json({ audit }, { status: 201 });
  } catch (err) {
    if (err instanceof SyntaxError) {
      return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
    }
    console.error('Audit error:', err);
    return NextResponse.json(
      { error: 'Unable to record compliance attestation.' },
      { status: 500 }
    );
  }
}
