import { NextRequest, NextResponse } from 'next/server';
import { requireApiSession } from '@/lib/rbac';
import { prisma } from '@/lib/prisma';
import { getClientIp } from '@/lib/auth';
import { recordActivity } from '@/lib/audit';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiSession(['FACULTY_RESEARCHER']);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const existing = await prisma.monitoringLog.findUnique({
    where: { id },
    include: { deployment: { include: { batch: true } } },
  });
  if (!existing) {
    return NextResponse.json({ error: 'Monitoring record not found.' }, { status: 404 });
  }

  const updated = await prisma.monitoringLog.update({
    where: { id },
    data: {
      validationStatus: 'VALIDATED',
      validatedById: auth.user.id,
      validatedAt: new Date(),
    },
  });

  await recordActivity({
    userId: auth.user.id,
    action: 'MONITORING_LOG_VALIDATED',
    category: 'CATALOG',
    entityType: 'MonitoringLog',
    entityId: updated.id,
    summary: `Validated monitoring log for ${existing.deployment.batch.batchCode} (${existing.deployment.siteName}).`,
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ monitoringLog: updated });
}
