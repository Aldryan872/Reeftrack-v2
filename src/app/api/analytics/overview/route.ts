import { NextResponse } from 'next/server';
import type { Prisma } from '@prisma/client';
import { BFAR_VISIBLE_STATUSES, requireApiSession } from '@/lib/rbac';
import { prisma } from '@/lib/prisma';

export async function GET() {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;

  const isBfar = auth.user.role === 'BFAR_LGU_OFFICIAL';
  const batchScope = isBfar ? { status: { in: BFAR_VISIBLE_STATUSES } } : undefined;

  // Sequential queries keep serverless/PgBouncer connection usage minimal (1 slot per request)
  const batches = await prisma.batch.findMany({
    where: batchScope,
    select: {
      id: true,
      batchCode: true,
      profileKey: true,
      status: true,
      latestMixScore: true,
      totalUnits: true,
      deployedUnits: true,
      createdAt: true,
      revisions: {
        orderBy: { revisionNumber: 'desc' },
        take: 1,
        select: { inputsJson: true },
      },
      qcInspections: {
        where: isBfar ? { validationStatus: 'VALIDATED' } : undefined,
        select: { result: true },
      },
      deployments: {
        select: {
          monitoringLogs: {
            where: isBfar ? { validationStatus: 'VALIDATED' } : undefined,
            select: { biocolonizationPercent: true },
          },
        },
      },
    },
    orderBy: { createdAt: 'asc' },
  });

  const inspections = await prisma.qualityInspection.findMany({
    where: isBfar
      ? {
          validationStatus: 'VALIDATED',
          batch: { status: { in: BFAR_VISIBLE_STATUSES } },
        }
      : undefined,
    select: { result: true, validationStatus: true },
  });

  const deployments = await prisma.deployment.findMany({
    where: isBfar ? { batch: { status: { in: BFAR_VISIBLE_STATUSES } } } : undefined,
    select: { unitsDeployed: true },
  });

  const monitoringLogs = await prisma.monitoringLog.findMany({
    where: isBfar
      ? {
          validationStatus: 'VALIDATED',
          deployment: { batch: { status: { in: BFAR_VISIBLE_STATUSES } } },
        }
      : undefined,
    orderBy: { monitoringDate: 'asc' },
    select: {
      monitoringDate: true,
      coralRecruitCount: true,
      avgCoralGrowthCm: true,
      biocolonizationPercent: true,
      reefHealthStatus: true,
      validationStatus: true,
      deployment: {
        select: {
          siteName: true,
          batch: { select: { batchCode: true } },
        },
      },
    },
  });

  const audits = await prisma.regulatoryAudit.findMany({
    select: { attestationStatus: true },
  });

  const pendingUsers =
    auth.user.role === 'FACULTY_RESEARCHER'
      ? await prisma.user.count({ where: { accountStatus: 'PENDING_APPROVAL' } })
      : 0;

  const qrScanWhere: Prisma.QrScanEventWhereInput | undefined =
    auth.user.role === 'STUDENT_TECHNICIAN'
      ? { scannedById: auth.user.id }
      : isBfar
        ? { batch: { status: { in: BFAR_VISIBLE_STATUSES } } }
        : undefined;
  const qrScansCount = await prisma.qrScanEvent.count({ where: qrScanWhere });

  const susAgg = await prisma.susEvaluationResponse.aggregate({
    _avg: { susScore: true },
    _count: { id: true },
  });

  const totalBatches = batches.length;
  const avgMixScore =
    totalBatches > 0
      ? Math.round(
          batches.reduce((acc, b) => acc + b.latestMixScore, 0) / totalBatches
        )
      : 0;

  const passedQc = inspections.filter((q) => q.result === 'PASSED').length;
  const failedQc = inspections.filter((q) => q.result === 'FAILED').length;
  const pendingQcCount = isBfar
    ? 0
    : inspections.filter((q) => q.validationStatus === 'PENDING_REVIEW').length;
  const qcPassRate =
    inspections.length > 0
      ? Math.round((passedQc / inspections.length) * 100)
      : 100;

  const totalUnitsProduced = batches.reduce((acc, b) => acc + b.totalUnits, 0);
  const totalUnitsDeployed = deployments.reduce((acc, d) => acc + d.unitsDeployed, 0);
  const pendingDrafts = isBfar
    ? 0
    : batches.filter((b) => b.status === 'DRAFT_PENDING_REVIEW').length;
  const pendingMonitoring = isBfar
    ? 0
    : monitoringLogs.filter((m) => m.validationStatus === 'PENDING_REVIEW').length;

  const stableHealthCount = monitoringLogs.filter(
    (m) => m.reefHealthStatus === 'EXCELLENT' || m.reefHealthStatus === 'GOOD'
  ).length;
  const stableReefHealthPct =
    monitoringLogs.length > 0
      ? Math.round((stableHealthCount / monitoringLogs.length) * 100)
      : 100;

  const susCount = susAgg._count.id;
  const susMeanScore =
    susCount > 0 && susAgg._avg.susScore != null
      ? Math.round(susAgg._avg.susScore * 10) / 10
      : 0;

  const statusBreakdownMap = new Map<string, number>();
  for (const b of batches) {
    statusBreakdownMap.set(b.status, (statusBreakdownMap.get(b.status) || 0) + 1);
  }
  const statusDistribution = Array.from(statusBreakdownMap.entries()).map(
    ([status, count]) => ({ status, count })
  );

  const mixPerformance = batches.map((b) => ({
    batchCode: b.batchCode,
    score: b.latestMixScore,
    units: b.totalUnits,
    deployed: b.deployedUnits,
    profile: b.profileKey === 'TERRACOTTA_KILN' ? 'Terracotta' : 'Stabilized',
  }));

  const ecologicalTrend = monitoringLogs.map((log) => ({
    date: log.monitoringDate.toISOString().slice(0, 10),
    site: log.deployment.siteName.replace('Pujada Bay — ', ''),
    batchCode: log.deployment.batch.batchCode,
    coralRecruits: log.coralRecruitCount,
    avgGrowthCm: log.avgCoralGrowthCm,
    biocolonizationPct: log.biocolonizationPercent,
    health: log.reefHealthStatus,
  }));

  const ingredientPerformance = batches
    .filter((b) => b.profileKey === 'STABILIZED_CLAY' && b.revisions.length > 0)
    .map((b) => {
      const latestRev = b.revisions[0];
      const inp = (latestRev.inputsJson as Record<string, number>) || {};
      const batchMonLogs = b.deployments.flatMap((d) => d.monitoringLogs);
      const avgBio =
        batchMonLogs.length > 0
          ? Math.round(
              batchMonLogs.reduce((acc, m) => acc + m.biocolonizationPercent, 0) /
                batchMonLogs.length
            )
          : 0;
      const qcPassed = b.qcInspections.some((q) => q.result === 'PASSED');
      return {
        batchCode: b.batchCode,
        clay: Number(inp.clayBasePct ?? 0),
        cement: Number(inp.portlandCementPct ?? 0),
        pozzolan: Number(inp.volcanicAshPozzolanPct ?? 0),
        fiber: Number(inp.coconutFiberPct ?? 0),
        curingDays: Number(inp.curingDurationDays ?? 0),
        mixScore: b.latestMixScore,
        avgBiocolonization: avgBio,
        qcStatus: qcPassed ? 'Passed' : 'In Progress',
      };
    });

  const timelineMap = new Map<
    string,
    { month: string; batches: number; unitsProduced: number; unitsDeployed: number }
  >();
  for (const b of batches) {
    const month = b.createdAt.toISOString().slice(0, 7);
    const entry = timelineMap.get(month) ?? {
      month,
      batches: 0,
      unitsProduced: 0,
      unitsDeployed: 0,
    };
    entry.batches += 1;
    entry.unitsProduced += b.totalUnits;
    entry.unitsDeployed += b.deployedUnits;
    timelineMap.set(month, entry);
  }
  const productionTimeline = Array.from(timelineMap.values()).sort((a, b) =>
    a.month.localeCompare(b.month)
  );

  return NextResponse.json({
    kpis: {
      totalBatches,
      avgMixScore,
      qcPassRate,
      passedQc,
      failedQc,
      pendingQcCount,
      totalUnitsProduced,
      totalUnitsDeployed,
      deploymentSites: deployments.length,
      monitoringLogsCount: monitoringLogs.length,
      qrScansCount,
      susMeanScore,
      susCount,
      verifiedAuditsCount: audits.filter(
        (a) => a.attestationStatus === 'COMPLIANT_VERIFIED'
      ).length,
      flaggedAuditsCount: audits.filter(
        (a) => a.attestationStatus === 'FLAGGED_FOR_REVIEW'
      ).length,
      stableReefHealthPct,
      pendingDrafts,
      pendingMonitoring,
      pendingUsers,
    },
    charts: {
      statusDistribution,
      ecologicalTrend,
      mixPerformance,
      ingredientPerformance,
      productionTimeline,
    },
  });
}
