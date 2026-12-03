import { NextRequest, NextResponse } from 'next/server';
import type { Prisma } from '@prisma/client';
import { requireApiSession } from '@/lib/rbac';
import { prisma } from '@/lib/prisma';
import {
  facilityDowntimeTagSchema,
  upsertBrickLogSchema,
} from '@/lib/validation/schemas';
import { parseSafePagination } from '@/lib/batch-state';
import {
  classifyDowntimeTags,
  formatUtcDateIso,
  normalizeUtcDate,
  recalculateFacilityLedgers,
} from '@/lib/acrpf/ledgerMath';
import { recordActivity } from '@/lib/audit';
import { getClientIp } from '@/lib/auth';

export async function GET(req: NextRequest) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const month = searchParams.get('month')?.trim(); // YYYY-MM
  const rawTag = searchParams.get('downtimeTag')?.trim();
  const search = searchParams.get('q')?.trim();

  const paging = parseSafePagination(searchParams, {
    limitParamName: 'limit',
    defaultPageSize: 200,
    maxPageSize: 365,
  });
  if (!paging.ok) {
    return NextResponse.json({ error: paging.error }, { status: 400 });
  }
  const limit = paging.pageSize;

  const where: Prisma.DailyBrickLogWhereInput = {};
  if (month) {
    if (!/^\d{4}-\d{2}$/.test(month)) {
      return NextResponse.json({ error: 'Invalid month filter (use YYYY-MM).' }, { status: 400 });
    }
    const [y, m] = month.split('-').map(Number);
    if (m < 1 || m > 12) {
      return NextResponse.json({ error: 'Invalid calendar month.' }, { status: 400 });
    }
    const start = new Date(Date.UTC(y, m - 1, 1));
    const end = new Date(Date.UTC(y, m, 1));
    where.logDate = { gte: start, lt: end };
  }
  if (rawTag) {
    const parsedTag = facilityDowntimeTagSchema.safeParse(rawTag);
    if (!parsedTag.success) {
      return NextResponse.json({ error: 'Invalid downtimeTag filter.' }, { status: 400 });
    }
    if (parsedTag.data !== 'NONE') {
      where.downtimeTag = parsedTag.data;
    }
  }
  if (search) {
    where.remarks = { contains: search, mode: 'insensitive' };
  }

  const logs = await prisma.dailyBrickLog.findMany({
    where,
    orderBy: { logDate: 'desc' },
    take: limit,
    include: {
      recordedBy: { select: { id: true, fullName: true } },
    },
  });

  const latestOverall = await prisma.dailyBrickLog.findFirst({
    orderBy: { logDate: 'desc' },
  });

  const allStats = await prisma.dailyBrickLog.aggregate({
    _sum: {
      newlyPrinted: true,
      miniBricksPrinted: true,
      loadedToKiln: true,
      deployedOrDelivered: true,
      crackedOrDamaged: true,
      reclaimedNewlyPrinted: true,
      reclaimedAirDried: true,
      dailyDeficit: true,
    },
    _count: { id: true },
  });

  const activeSchedule = await prisma.staffRotationSchedule.findFirst({
    where: { isActive: true },
    select: { dailyBrickTarget: true, dailyClayTargetKg: true, name: true, templateType: true },
  });
  const physicalAuditsCount = await prisma.physicalInventoryAudit.count();

  return NextResponse.json({
    logs,
    kpis: {
      totalDaysLogged: allStats._count.id,
      physicalAuditsCount,
      latestDate: latestOverall ? formatUtcDateIso(latestOverall.logDate) : null,
      latestAirDried: latestOverall?.totalAirDried ?? 0,
      latestFiredUsable: latestOverall?.totalFiredUsable ?? 0,
      latestOverallTotal: latestOverall?.overallTotal ?? 0,
      totalPrinted: allStats._sum.newlyPrinted ?? 0,
      totalMiniBricks: allStats._sum.miniBricksPrinted ?? 0,
      totalLoadedToKiln: allStats._sum.loadedToKiln ?? 0,
      totalDeployedOrDelivered: allStats._sum.deployedOrDelivered ?? 0,
      totalCrackedOrDamaged: allStats._sum.crackedOrDamaged ?? 0,
      totalReclaimed:
        (allStats._sum.reclaimedNewlyPrinted ?? 0) + (allStats._sum.reclaimedAirDried ?? 0),
      cumulativeDeficit: allStats._sum.dailyDeficit ?? 0,
      activeDailyTarget: activeSchedule?.dailyBrickTarget ?? 20,
      activeClayTargetKg: activeSchedule?.dailyClayTargetKg ?? 250,
    },
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireApiSession(['FACULTY_RESEARCHER', 'STUDENT_TECHNICIAN']);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const parsed = upsertBrickLogSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid brick log payload' },
        { status: 400 }
      );
    }

    const logDate = normalizeUtcDate(parsed.data.logDate);
    const autoClassified = classifyDowntimeTags(parsed.data.remarks);
    const finalPrimaryTag =
      parsed.data.downtimeTag !== 'NONE' ? parsed.data.downtimeTag : autoClassified.primary;
    const finalSecondaryTags =
      parsed.data.secondaryTags.length > 0
        ? parsed.data.secondaryTags
        : autoClassified.secondary;

    const { refreshed, recalc, upsertedId } = await prisma.$transaction(
      async (tx) => {
        const upserted = await tx.dailyBrickLog.upsert({
          where: { logDate },
          update: {
            newlyPrinted: parsed.data.newlyPrinted,
            miniBricksPrinted: parsed.data.miniBricksPrinted,
            loadedToKiln: parsed.data.loadedToKiln,
            reclaimedNewlyPrinted: parsed.data.reclaimedNewlyPrinted,
            reclaimedAirDried: parsed.data.reclaimedAirDried,
            preFilledSikaAvailable: parsed.data.preFilledSikaAvailable,
            deployedOrDelivered: parsed.data.deployedOrDelivered,
            crackedOrDamaged: parsed.data.crackedOrDamaged,
            dailyTarget: parsed.data.dailyTarget,
            actualCountAirDried: parsed.data.actualCountAirDried ?? null,
            actualCountFired: parsed.data.actualCountFired ?? null,
            downtimeTag: finalPrimaryTag,
            secondaryTagsJson: finalSecondaryTags as Prisma.InputJsonValue,
            remarks: parsed.data.remarks?.trim() || null,
            recordedById: auth.user.id,
          },
          create: {
            logDate,
            newlyPrinted: parsed.data.newlyPrinted,
            miniBricksPrinted: parsed.data.miniBricksPrinted,
            loadedToKiln: parsed.data.loadedToKiln,
            reclaimedNewlyPrinted: parsed.data.reclaimedNewlyPrinted,
            reclaimedAirDried: parsed.data.reclaimedAirDried,
            preFilledSikaAvailable: parsed.data.preFilledSikaAvailable,
            deployedOrDelivered: parsed.data.deployedOrDelivered,
            crackedOrDamaged: parsed.data.crackedOrDamaged,
            dailyTarget: parsed.data.dailyTarget,
            actualCountAirDried: parsed.data.actualCountAirDried ?? null,
            actualCountFired: parsed.data.actualCountFired ?? null,
            downtimeTag: finalPrimaryTag,
            secondaryTagsJson: finalSecondaryTags as Prisma.InputJsonValue,
            remarks: parsed.data.remarks?.trim() || null,
            recordedById: auth.user.id,
          },
        });

        const ledgerSummary = await recalculateFacilityLedgers(tx);
        const latestRow = await tx.dailyBrickLog.findUnique({ where: { id: upserted.id } });
        return { refreshed: latestRow, recalc: ledgerSummary, upsertedId: upserted.id };
      },
      { timeout: 20_000 }
    );

    await recordActivity({
      userId: auth.user.id,
      action: 'BRICK_LEDGER_LOGGED',
      category: 'OPERATIONS',
      entityType: 'DailyBrickLog',
      entityId: upsertedId,
      summary: `Logged brick production for ${formatUtcDateIso(logDate)}: ${parsed.data.newlyPrinted} printed, ${parsed.data.loadedToKiln} loaded to kiln, ${parsed.data.deployedOrDelivered} dispatched.`,
      metadata: { logDate: formatUtcDateIso(logDate), recalc },
      ipAddress: getClientIp(req),
    });

    return NextResponse.json({ log: refreshed, recalc }, { status: 201 });
  } catch (err) {
    if (err instanceof SyntaxError) {
      return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
    }
    console.error('Brick log upsert error:', err);
    return NextResponse.json({ error: 'Unable to save daily brick log.' }, { status: 500 });
  }
}
