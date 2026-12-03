import { NextRequest, NextResponse } from 'next/server';
import { requireApiSession } from '@/lib/rbac';
import { prisma } from '@/lib/prisma';
import { getClientIp } from '@/lib/auth';
import { recordActivity } from '@/lib/audit';

export async function GET(req: NextRequest) {
  const auth = await requireApiSession(['FACULTY_RESEARCHER']);
  if (!auth.ok) return auth.response;

  const [
    profiles,
    batches,
    deployments,
    monitoringLogs,
    audits,
    susEvaluations,
    dailyBrickLogs,
    dailyClayMixLogs,
    kilnFiringRuns,
    brickDispatches,
    physicalInventoryAudits,
    staffRotationSchedules,
  ] = await Promise.all([
    prisma.mixtureRuleProfile.findMany(),
    prisma.batch.findMany({
      include: { revisions: true, curingLogs: true, qcInspections: true },
    }),
    prisma.deployment.findMany(),
    prisma.monitoringLog.findMany({ include: { attachments: true } }),
    prisma.regulatoryAudit.findMany(),
    prisma.susEvaluationResponse.findMany(),
    prisma.dailyBrickLog.findMany({ orderBy: { logDate: 'asc' } }),
    prisma.dailyClayMixLog.findMany({ orderBy: { logDate: 'asc' } }),
    prisma.kilnFiringRun.findMany({ orderBy: { firingDate: 'asc' } }),
    prisma.brickDispatch.findMany({ orderBy: { dispatchDate: 'asc' } }),
    prisma.physicalInventoryAudit.findMany({ orderBy: { auditDate: 'desc' } }),
    prisma.staffRotationSchedule.findMany({ include: { slots: true } }),
  ]);

  await recordActivity({
    userId: auth.user.id,
    action: 'ARCHIVE_BACKUP_EXPORTED',
    category: 'ARCHIVE',
    entityType: 'Backup',
    summary: `Generated full JSON archive backup (${batches.length} batches, ${deployments.length} deployments, ${dailyBrickLogs.length} ACRPF brick days, ${kilnFiringRuns.length} kiln runs).`,
    ipAddress: getClientIp(req),
  });

  return new NextResponse(
    JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        facility: 'DOrSU Artificial Clay Reefs Production Facility (ACRPF)',
        exportedBy: auth.user.email,
        data: {
          profiles,
          batches,
          deployments,
          monitoringLogs,
          audits,
          susEvaluations,
          dailyBrickLogs,
          dailyClayMixLogs,
          kilnFiringRuns,
          brickDispatches,
          physicalInventoryAudits,
          staffRotationSchedules,
        },
      },
      null,
      2
    ),
    {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Content-Disposition': `attachment; filename="reeftrack-acrpf-backup-${new Date().toISOString().slice(0, 10)}.json"`,
      },
    }
  );
}
