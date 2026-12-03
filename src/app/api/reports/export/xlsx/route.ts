import { NextRequest, NextResponse } from 'next/server';
import ExcelJS from 'exceljs';
import type { BatchStatus, Prisma, RuleProfileKey } from '@prisma/client';
import { BFAR_VISIBLE_STATUSES, requireApiSession } from '@/lib/rbac';
import { prisma } from '@/lib/prisma';
import { batchStatusSchema, ruleProfileKeySchema } from '@/lib/validation/schemas';
import { isValidIsoDateString } from '@/lib/batch-state';
import { sanitizeSpreadsheetCell } from '@/lib/security';
import { getClientIp } from '@/lib/auth';
import { recordActivity } from '@/lib/audit';

export async function GET(req: NextRequest) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;

  const isBfar = auth.user.role === 'BFAR_LGU_OFFICIAL';
  const { searchParams } = new URL(req.url);
  const rawStatus = searchParams.get('status');
  const rawProfile = searchParams.get('profile');
  const fromParam = searchParams.get('from');
  const toParam = searchParams.get('to');

  let statusParam: BatchStatus | null = null;
  if (rawStatus) {
    const parsedStatus = batchStatusSchema.safeParse(rawStatus);
    if (!parsedStatus.success) {
      return NextResponse.json({ error: 'Invalid status export filter.' }, { status: 400 });
    }
    statusParam = parsedStatus.data;
  }

  let profileParam: RuleProfileKey | null = null;
  if (rawProfile) {
    const parsedProfile = ruleProfileKeySchema.safeParse(rawProfile);
    if (!parsedProfile.success) {
      return NextResponse.json({ error: 'Invalid profile export filter.' }, { status: 400 });
    }
    profileParam = parsedProfile.data;
  }

  if (fromParam && !isValidIsoDateString(fromParam)) {
    return NextResponse.json({ error: 'Invalid "from" date (use YYYY-MM-DD).' }, { status: 400 });
  }
  if (toParam && !isValidIsoDateString(toParam)) {
    return NextResponse.json({ error: 'Invalid "to" date (use YYYY-MM-DD).' }, { status: 400 });
  }

  const batchWhere: Prisma.BatchWhereInput = {};
  if (isBfar) {
    batchWhere.status =
      statusParam && BFAR_VISIBLE_STATUSES.includes(statusParam)
        ? statusParam
        : { in: BFAR_VISIBLE_STATUSES };
  } else if (statusParam) {
    batchWhere.status = statusParam;
  }
  if (profileParam) {
    batchWhere.profileKey = profileParam;
  }
  if (fromParam || toParam) {
    batchWhere.createdAt = {
      ...(fromParam ? { gte: new Date(fromParam) } : {}),
      ...(toParam ? { lte: new Date(`${toParam}T23:59:59.999Z`) } : {}),
    };
  }

  // Run sequentially to stay gentle on serverless/PgBouncer connection pools
  const batches = await prisma.batch.findMany({
    where: batchWhere,
    orderBy: { batchCode: 'asc' },
    include: {
      createdBy: { select: { fullName: true } },
      validatedBy: { select: { fullName: true } },
    },
  });
  const deployments = await prisma.deployment.findMany({
    where: { batch: batchWhere },
    orderBy: { deploymentDate: 'desc' },
    include: {
      batch: { select: { batchCode: true, title: true } },
      recordedBy: { select: { fullName: true } },
    },
  });
  const monitoringLogs = await prisma.monitoringLog.findMany({
    where: {
      ...(isBfar ? { validationStatus: 'VALIDATED' } : {}),
      deployment: { batch: batchWhere },
    },
    orderBy: { monitoringDate: 'desc' },
    include: {
      deployment: {
        include: { batch: { select: { batchCode: true } } },
      },
      recordedBy: { select: { fullName: true } },
    },
  });
  const audits = await prisma.regulatoryAudit.findMany({
    where: isBfar
      ? {
          OR: [
            { batch: batchWhere },
            { deployment: { batch: batchWhere } },
          ],
        }
      : undefined,
    orderBy: { createdAt: 'desc' },
    include: {
      auditor: { select: { fullName: true, organization: true } },
      batch: { select: { batchCode: true } },
    },
  });
  const brickLogs = await prisma.dailyBrickLog.findMany({
    orderBy: { logDate: 'asc' },
  });
  const clayLogs = await prisma.dailyClayMixLog.findMany({
    orderBy: { logDate: 'asc' },
  });
  const kilnRuns = await prisma.kilnFiringRun.findMany({
    orderBy: { firingDate: 'asc' },
    include: { batch: { select: { batchCode: true } } },
  });
  const dispatches = await prisma.brickDispatch.findMany({
    orderBy: { dispatchDate: 'asc' },
  });
  const physicalAudits = await prisma.physicalInventoryAudit.findMany({
    orderBy: { auditDate: 'desc' },
  });
  const activeRoster = await prisma.staffRotationSchedule.findFirst({
    where: { isActive: true },
    include: {
      slots: { orderBy: [{ taskCategory: 'asc' }, { dayOfWeek: 'asc' }] },
    },
  });

  const wb = new ExcelJS.Workbook();
  wb.creator = 'ReefTrack V2 — DOrSU ACRPF';
  wb.created = new Date();

  const headerStyle = {
    font: { bold: true, color: { argb: 'FFFFFFFF' } },
    fill: {
      type: 'pattern' as const,
      pattern: 'solid' as const,
      fgColor: { argb: 'FF132B3A' },
    },
  };

  const batchSheet = wb.addWorksheet('Production Batches');
  batchSheet.columns = [
    { header: 'Batch Code', key: 'batchCode', width: 16 },
    { header: 'Title', key: 'title', width: 38 },
    { header: 'Profile', key: 'profileKey', width: 18 },
    { header: 'Status', key: 'status', width: 22 },
    { header: 'Mix Score', key: 'score', width: 12 },
    { header: 'Suitability', key: 'suitability', width: 16 },
    { header: 'Mixture Composition', key: 'mix', width: 46 },
    { header: 'Total Units', key: 'totalUnits', width: 12 },
    { header: 'Deployed Units', key: 'deployedUnits', width: 14 },
    { header: 'Created By', key: 'createdBy', width: 24 },
    { header: 'Validated By', key: 'validatedBy', width: 24 },
  ];
  batchSheet.getRow(1).eachCell((cell) => Object.assign(cell, headerStyle));
  for (const b of batches) {
    batchSheet.addRow({
      batchCode: sanitizeSpreadsheetCell(b.batchCode),
      title: sanitizeSpreadsheetCell(b.title),
      profileKey: b.profileKey,
      status: b.status,
      score: b.latestMixScore,
      suitability: b.latestSuitability,
      mix: sanitizeSpreadsheetCell(b.mixSummaryText),
      totalUnits: b.totalUnits,
      deployedUnits: b.deployedUnits,
      createdBy: sanitizeSpreadsheetCell(b.createdBy.fullName),
      validatedBy: sanitizeSpreadsheetCell(b.validatedBy?.fullName ?? 'Pending'),
    });
  }

  const depSheet = wb.addWorksheet('GPS Deployments');
  depSheet.columns = [
    { header: 'Batch Code', key: 'batchCode', width: 16 },
    { header: 'Deployment Site', key: 'siteName', width: 36 },
    { header: 'Municipality', key: 'municipality', width: 18 },
    { header: 'Latitude', key: 'latitude', width: 14 },
    { header: 'Longitude', key: 'longitude', width: 14 },
    { header: 'Depth (m)', key: 'depth', width: 12 },
    { header: 'Units Deployed', key: 'units', width: 15 },
    { header: 'Date', key: 'date', width: 16 },
    { header: 'Recorded By', key: 'recordedBy', width: 24 },
  ];
  depSheet.getRow(1).eachCell((cell) => Object.assign(cell, headerStyle));
  for (const d of deployments) {
    depSheet.addRow({
      batchCode: sanitizeSpreadsheetCell(d.batch.batchCode),
      siteName: sanitizeSpreadsheetCell(d.siteName),
      municipality: sanitizeSpreadsheetCell(d.municipality),
      latitude: d.latitude,
      longitude: d.longitude,
      depth: d.waterDepthMeters ?? '',
      units: d.unitsDeployed,
      date: d.deploymentDate.toISOString().slice(0, 10),
      recordedBy: sanitizeSpreadsheetCell(d.recordedBy.fullName),
    });
  }

  const monSheet = wb.addWorksheet('Ecological Monitoring');
  monSheet.columns = [
    { header: 'Batch Code', key: 'batchCode', width: 16 },
    { header: 'Site', key: 'site', width: 34 },
    { header: 'Date', key: 'date', width: 14 },
    { header: 'Condition', key: 'condition', width: 18 },
    { header: 'Reef Health', key: 'health', width: 14 },
    { header: 'Coral Recruits', key: 'recruits', width: 15 },
    { header: 'Avg Growth (cm)', key: 'growth', width: 16 },
    { header: 'Biocolonization (%)', key: 'bio', width: 18 },
    { header: 'Validation', key: 'validation', width: 16 },
    { header: 'Field Notes', key: 'notes', width: 48 },
  ];
  monSheet.getRow(1).eachCell((cell) => Object.assign(cell, headerStyle));
  for (const m of monitoringLogs) {
    monSheet.addRow({
      batchCode: sanitizeSpreadsheetCell(m.deployment.batch.batchCode),
      site: sanitizeSpreadsheetCell(m.deployment.siteName),
      date: m.monitoringDate.toISOString().slice(0, 10),
      condition: m.structuralCondition,
      health: m.reefHealthStatus,
      recruits: m.coralRecruitCount,
      growth: m.avgCoralGrowthCm,
      bio: m.biocolonizationPercent,
      validation: m.validationStatus,
      notes: sanitizeSpreadsheetCell(m.fieldNotes),
    });
  }

  const audSheet = wb.addWorksheet('BFAR Compliance Audits');
  audSheet.columns = [
    { header: 'Batch Code', key: 'batchCode', width: 16 },
    { header: 'Status', key: 'status', width: 22 },
    { header: 'Auditor', key: 'auditor', width: 26 },
    { header: 'Organization', key: 'org', width: 34 },
    { header: 'Date', key: 'date', width: 16 },
    { header: 'Remarks', key: 'remarks', width: 52 },
  ];
  audSheet.getRow(1).eachCell((cell) => Object.assign(cell, headerStyle));
  for (const a of audits) {
    audSheet.addRow({
      batchCode: sanitizeSpreadsheetCell(a.batch?.batchCode ?? 'Site Audit'),
      status: a.attestationStatus,
      auditor: sanitizeSpreadsheetCell(a.auditor.fullName),
      org: sanitizeSpreadsheetCell(a.auditor.organization),
      date: a.createdAt.toISOString().slice(0, 10),
      remarks: sanitizeSpreadsheetCell(a.remarks),
    });
  }

  // ACRPF Operational Worksheets (formula-safe, zero #VALUE! errors)
  const brickSheet = wb.addWorksheet('Brick Production Ledger');
  brickSheet.columns = [
    { header: 'Date', key: 'date', width: 13 },
    { header: 'Newly Printed', key: 'printed', width: 14 },
    { header: 'Mini Bricks', key: 'mini', width: 12 },
    { header: 'Loaded to Kiln', key: 'kiln', width: 15 },
    { header: 'Reclaimed (New)', key: 'recNew', width: 16 },
    { header: 'Reclaimed (Air)', key: 'recAir', width: 16 },
    { header: 'Deployed/Delivered', key: 'dep', width: 18 },
    { header: 'Cracked/Damaged', key: 'crk', width: 16 },
    { header: 'Total Air Dried', key: 'air', width: 15 },
    { header: 'Total Fired (Usable)', key: 'fired', width: 18 },
    { header: 'Overall Total', key: 'overall', width: 14 },
    { header: 'Daily Target', key: 'target', width: 13 },
    { header: 'Deficit', key: 'deficit', width: 11 },
    { header: 'Downtime Tag', key: 'tag', width: 22 },
    { header: 'Remarks', key: 'remarks', width: 44 },
  ];
  brickSheet.getRow(1).eachCell((cell) => Object.assign(cell, headerStyle));
  for (const b of brickLogs) {
    brickSheet.addRow({
      date: b.logDate.toISOString().slice(0, 10),
      printed: b.newlyPrinted,
      mini: b.miniBricksPrinted,
      kiln: b.loadedToKiln,
      recNew: b.reclaimedNewlyPrinted,
      recAir: b.reclaimedAirDried,
      dep: b.deployedOrDelivered,
      crk: b.crackedOrDamaged,
      air: b.totalAirDried,
      fired: b.totalFiredUsable,
      overall: b.overallTotal,
      target: b.dailyTarget,
      deficit: b.dailyDeficit,
      tag: b.downtimeTag,
      remarks: sanitizeSpreadsheetCell(b.remarks ?? ''),
    });
  }

  const claySheet = wb.addWorksheet('Clay & RTP Mass-Balance');
  claySheet.columns = [
    { header: 'Date', key: 'date', width: 13 },
    { header: 'Taguibo Bags', key: 'taguibo', width: 14 },
    { header: 'Calapagan (kg)', key: 'calapagan', width: 15 },
    { header: 'Fine Sand (kg)', key: 'sand', width: 14 },
    { header: 'Soaked (kg)', key: 'soaked', width: 13 },
    { header: 'Total Soaked (kg)', key: 'totSoaked', width: 17 },
    { header: 'Prepared RTP (kg)', key: 'prep', width: 17 },
    { header: 'Reclaimed RTP (kg)', key: 'rec', width: 17 },
    { header: 'Used RTP (kg)', key: 'used', width: 14 },
    { header: 'Remaining RTP (kg)', key: 'rem', width: 18 },
    { header: 'kg/Brick', key: 'eff', width: 11 },
    { header: 'Remarks', key: 'remarks', width: 42 },
  ];
  claySheet.getRow(1).eachCell((cell) => Object.assign(cell, headerStyle));
  for (const c of clayLogs) {
    claySheet.addRow({
      date: c.logDate.toISOString().slice(0, 10),
      taguibo: c.availableTaguiboBags ?? '',
      calapagan: c.availableCalapaganKg ?? '',
      sand: c.availableFineSandKg ?? '',
      soaked: c.soakedClayKg,
      totSoaked: c.totalSoakedMixtureKg,
      prep: c.preparedRtpKg,
      rec: c.reclaimedRtpKg,
      used: c.usedRtpKg,
      rem: c.remainingRtpKg,
      eff: c.kgPerBrickEfficiency ?? '',
      remarks: sanitizeSpreadsheetCell(c.remarks ?? ''),
    });
  }

  const kilnSheet = wb.addWorksheet('Kiln Firing Runs');
  kilnSheet.columns = [
    { header: 'Firing Lot Code', key: 'code', width: 20 },
    { header: 'Date', key: 'date', width: 13 },
    { header: 'Kiln', key: 'kiln', width: 15 },
    { header: 'Loaded', key: 'loaded', width: 10 },
    { header: 'Good Yield', key: 'good', width: 12 },
    { header: 'Hairline', key: 'hairline', width: 11 },
    { header: 'Major', key: 'major', width: 10 },
    { header: 'Over Burnt', key: 'over', width: 12 },
    { header: 'Accidental', key: 'acc', width: 12 },
    { header: 'Peak °C', key: 'temp', width: 10 },
    { header: 'Hours', key: 'hrs', width: 9 },
    { header: 'Sika Ready', key: 'sika', width: 12 },
    { header: 'QR Batch', key: 'qr', width: 20 },
    { header: 'Notes', key: 'notes', width: 42 },
  ];
  kilnSheet.getRow(1).eachCell((cell) => Object.assign(cell, headerStyle));
  for (const k of kilnRuns) {
    kilnSheet.addRow({
      code: sanitizeSpreadsheetCell(k.firingCode),
      date: k.firingDate.toISOString().slice(0, 10),
      kiln: k.kilnType === 'CHINA_LARGE' ? 'China Kiln' : 'Reyes Kiln',
      loaded: k.bricksLoaded,
      good: k.goodBricks,
      hairline: k.hairlineCracks,
      major: k.majorCracks,
      over: k.overBurntCount,
      acc: k.accidentalDamage,
      temp: k.peakTempC,
      hrs: k.firingHours,
      sika: k.sikaPreFilledCount,
      qr: sanitizeSpreadsheetCell(k.batch?.batchCode ?? 'Unlinked'),
      notes: sanitizeSpreadsheetCell(k.firingCurveNotes ?? ''),
    });
  }

  const dispatchSheet = wb.addWorksheet('Brick Dispatches');
  dispatchSheet.columns = [
    { header: 'Date', key: 'date', width: 13 },
    { header: 'Type', key: 'type', width: 20 },
    { header: 'Destination', key: 'dest', width: 34 },
    { header: 'Recipient', key: 'rec', width: 26 },
    { header: 'Qty Out', key: 'out', width: 11 },
    { header: 'Sika Used', key: 'sika', width: 11 },
    { header: 'Returned', key: 'ret', width: 11 },
    { header: 'Damaged Return', key: 'dmg', width: 15 },
    { header: 'Retained', key: 'retained', width: 11 },
    { header: 'Remarks', key: 'remarks', width: 42 },
  ];
  dispatchSheet.getRow(1).eachCell((cell) => Object.assign(cell, headerStyle));
  for (const d of dispatches) {
    dispatchSheet.addRow({
      date: d.dispatchDate.toISOString().slice(0, 10),
      type: d.dispatchType,
      dest: sanitizeSpreadsheetCell(d.destinationName),
      rec: sanitizeSpreadsheetCell(d.recipientName ?? ''),
      out: d.quantityOut,
      sika: d.sikaPreFilledUsed,
      ret: d.quantityReturned,
      dmg: d.damagedOnReturn,
      retained: d.retainedByRecipient,
      remarks: sanitizeSpreadsheetCell(d.remarks ?? ''),
    });
  }

  const physSheet = wb.addWorksheet('Physical Audits');
  physSheet.columns = [
    { header: 'Audit Date', key: 'date', width: 13 },
    { header: 'Air Dried', key: 'air', width: 12 },
    { header: 'Fired Total', key: 'fired', width: 13 },
    { header: 'Good w/o Sika', key: 'noSika', width: 15 },
    { header: 'With Sika', key: 'sika', width: 12 },
    { header: 'Cracked', key: 'crk', width: 11 },
    { header: 'Porosity Test', key: 'por', width: 14 },
    { header: 'Display', key: 'disp', width: 11 },
    { header: 'Air Variance', key: 'airVar', width: 14 },
    { header: 'Fired Variance', key: 'firedVar', width: 15 },
    { header: 'Notes', key: 'notes', width: 46 },
  ];
  physSheet.getRow(1).eachCell((cell) => Object.assign(cell, headerStyle));
  for (const p of physicalAudits) {
    physSheet.addRow({
      date: p.auditDate.toISOString().slice(0, 10),
      air: p.airDriedCount,
      fired: p.firedTotalCount,
      noSika: p.goodWithoutSika,
      sika: p.goodWithSika,
      crk: p.crackedCount,
      por: p.porosityTestingCount,
      disp: p.displayCount,
      airVar: p.airDriedVariance,
      firedVar: p.firedVariance,
      notes: sanitizeSpreadsheetCell(p.notes ?? ''),
    });
  }

  if (activeRoster) {
    const rosterSheet = wb.addWorksheet('Staff Rotation Roster');
    rosterSheet.columns = [
      { header: 'Task Category', key: 'task', width: 26 },
      { header: 'Monday', key: 'mon', width: 20 },
      { header: 'Tuesday', key: 'tue', width: 18 },
      { header: 'Wednesday', key: 'wed', width: 18 },
      { header: 'Thursday', key: 'thu', width: 18 },
      { header: 'Friday', key: 'fri', width: 18 },
      { header: 'Target', key: 'target', width: 32 },
    ];
    rosterSheet.getRow(1).eachCell((cell) => Object.assign(cell, headerStyle));
    for (const cat of ['PRINTING', 'WET_MIXING_KNEADING', 'DRY_GRINDING_MIXING'] as const) {
      const catSlots = activeRoster.slots.filter((s) => s.taskCategory === cat);
      const byDay = (d: number) => {
        const s = catSlots.find((x) => x.dayOfWeek === d);
        if (!s) return '';
        return s.backupNames ? `${s.assignedNames} / (${s.backupNames})` : s.assignedNames;
      };
      rosterSheet.addRow({
        task: cat.replace(/_/g, ' '),
        mon: sanitizeSpreadsheetCell(byDay(1)),
        tue: sanitizeSpreadsheetCell(byDay(2)),
        wed: sanitizeSpreadsheetCell(byDay(3)),
        thu: sanitizeSpreadsheetCell(byDay(4)),
        fri: sanitizeSpreadsheetCell(byDay(5)),
        target: sanitizeSpreadsheetCell(catSlots[0]?.targetText ?? ''),
      });
    }
  }

  const buffer = await wb.xlsx.writeBuffer();

  await recordActivity({
    userId: auth.user.id,
    action: 'EXCEL_REPORT_EXPORTED',
    category: 'REPORTS',
    entityType: 'Report',
    summary: `Exported filtered ReefTrack Excel workbook (${batches.length} batches).`,
    ipAddress: getClientIp(req),
  });

  return new NextResponse(Buffer.from(buffer), {
    status: 200,
    headers: {
      'Content-Type':
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="ReefTrack-DOrSU-Report-${new Date().toISOString().slice(0, 10)}.xlsx"`,
    },
  });
}
