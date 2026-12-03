import { NextResponse } from 'next/server';
import type { FacilityDowntimeTag } from '@prisma/client';
import { requireApiSession } from '@/lib/rbac';
import { prisma } from '@/lib/prisma';
import { DOWNTIME_TAG_LABELS, formatUtcDateIso } from '@/lib/acrpf/ledgerMath';

export async function GET() {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;

  // Sequential queries keep pooled Postgres connection pressure minimal
  const brickLogs = await prisma.dailyBrickLog.findMany({
    orderBy: { logDate: 'asc' },
  });
  const clayLogs = await prisma.dailyClayMixLog.findMany({
    orderBy: { logDate: 'asc' },
  });
  const kilnRuns = await prisma.kilnFiringRun.findMany({
    orderBy: { firingDate: 'asc' },
  });
  const dispatches = await prisma.brickDispatch.findMany({
    orderBy: { dispatchDate: 'asc' },
  });

  // 1. Monthly & Daily Output vs Target + Stock Trend
  const stockTimeline = brickLogs.map((b) => ({
    date: formatUtcDateIso(b.logDate),
    printed: b.newlyPrinted,
    target: b.dailyTarget,
    deficit: b.dailyDeficit,
    airDried: b.totalAirDried,
    firedUsable: b.totalFiredUsable,
    overallTotal: b.overallTotal,
    loadedToKiln: b.loadedToKiln,
  }));

  const monthlyMap = new Map<
    string,
    { month: string; printed: number; target: number; kilnLoaded: number; deployed: number; cracked: number }
  >();
  for (const b of brickLogs) {
    const month = formatUtcDateIso(b.logDate).slice(0, 7);
    const cur = monthlyMap.get(month) || {
      month,
      printed: 0,
      target: 0,
      kilnLoaded: 0,
      deployed: 0,
      cracked: 0,
    };
    cur.printed += b.newlyPrinted;
    cur.target += b.dailyTarget;
    cur.kilnLoaded += b.loadedToKiln;
    cur.deployed += b.deployedOrDelivered;
    cur.cracked += b.crackedOrDamaged;
    monthlyMap.set(month, cur);
  }
  const monthlyProduction = Array.from(monthlyMap.values());

  // 2. Reyes vs China Kiln Yield & Defect Comparison
  const buildKilnRow = (kilnType: 'REYES_SMALL' | 'CHINA_LARGE', label: string) => {
    const runs = kilnRuns.filter((k) => k.kilnType === kilnType);
    const loaded = runs.reduce((s, r) => s + r.bricksLoaded, 0);
    const good = runs.reduce((s, r) => s + r.goodBricks, 0);
    const hairline = runs.reduce((s, r) => s + r.hairlineCracks, 0);
    const major = runs.reduce((s, r) => s + r.majorCracks, 0);
    const overBurnt = runs.reduce((s, r) => s + r.overBurntCount, 0);
    const accidental = runs.reduce((s, r) => s + r.accidentalDamage, 0);
    return {
      kiln: label,
      kilnType,
      runs: runs.length,
      loaded,
      good,
      hairline,
      major,
      overBurnt,
      accidental,
      yieldPct: loaded > 0 ? Math.round((good / loaded) * 1000) / 10 : 0,
      crackRatePct:
        loaded > 0
          ? Math.round(((hairline + major + overBurnt + accidental) / loaded) * 1000) / 10
          : 0,
    };
  };
  const kilnComparison = [
    buildKilnRow('REYES_SMALL', 'Reyes Kiln (29–30 cap)'),
    buildKilnRow('CHINA_LARGE', 'China Kiln (105–164 cap)'),
  ];

  // 3. Downtime & Defect Root-Cause Pareto
  const tagCounts = new Map<FacilityDowntimeTag, number>();
  const bumpTag = (tag: FacilityDowntimeTag) => {
    if (tag === 'NONE') return;
    tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1);
  };
  const brickTagByDate = new Map<string, FacilityDowntimeTag>();
  for (const b of brickLogs) {
    brickTagByDate.set(formatUtcDateIso(b.logDate), b.downtimeTag);
    bumpTag(b.downtimeTag);
    if (Array.isArray(b.secondaryTagsJson)) {
      for (const sec of b.secondaryTagsJson as FacilityDowntimeTag[]) {
        bumpTag(sec);
      }
    }
  }
  for (const c of clayLogs) {
    if (c.downtimeTag !== 'NONE') {
      // Avoid double-counting identical date/tag already on brick log
      const sameDayTag = brickTagByDate.get(formatUtcDateIso(c.logDate));
      if (!sameDayTag || sameDayTag !== c.downtimeTag) {
        bumpTag(c.downtimeTag);
      }
    }
  }
  const sortedTags = Array.from(tagCounts.entries()).sort((a, b) => b[1] - a[1]);
  const totalIncidents = sortedTags.reduce((s, [, count]) => s + count, 0) || 1;
  let runningPct = 0;
  const downtimePareto = sortedTags.map(([tag, incidents]) => {
    runningPct += (incidents / totalIncidents) * 100;
    return {
      tag,
      label: DOWNTIME_TAG_LABELS[tag] || tag,
      incidents,
      cumulativePct: Math.min(100, Math.round(runningPct)),
    };
  });

  // 4. Clay & RTP Mass-Balance & kg/brick Efficiency Series
  const rtpSeries = clayLogs.map((c) => ({
    date: formatUtcDateIso(c.logDate),
    soakedKg: c.soakedClayKg,
    preparedRtpKg: c.preparedRtpKg,
    usedRtpKg: c.usedRtpKg,
    remainingRtpKg: c.remainingRtpKg,
    kgPerBrick: c.kgPerBrickEfficiency,
    targetKgPerBrick: 8.0,
  }));

  // 5. Dispatch Breakdown
  const dispatchSummary = {
    pujadaDeployed: dispatches
      .filter((d) => d.dispatchType === 'PUJADA_DEPLOYMENT')
      .reduce((s, d) => s + d.quantityOut, 0),
    externalShipped: dispatches
      .filter((d) => d.dispatchType === 'EXTERNAL_SHIPMENT')
      .reduce((s, d) => s + d.quantityOut, 0),
    exhibitOut: dispatches
      .filter((d) => d.dispatchType === 'EXHIBIT_DISPLAY')
      .reduce((s, d) => s + d.quantityOut, 0),
    exhibitReturned: dispatches
      .filter((d) => d.dispatchType === 'EXHIBIT_DISPLAY')
      .reduce((s, d) => s + d.quantityReturned, 0),
    porosityTesting: dispatches
      .filter((d) => d.dispatchType === 'POROSITY_TESTING')
      .reduce((s, d) => s + d.quantityOut, 0),
  };

  return NextResponse.json({
    stockTimeline,
    monthlyProduction,
    kilnComparison,
    downtimePareto,
    rtpSeries,
    dispatchSummary,
  });
}
