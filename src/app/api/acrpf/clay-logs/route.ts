import { NextRequest, NextResponse } from 'next/server';
import type { Prisma } from '@prisma/client';
import { requireApiSession } from '@/lib/rbac';
import { prisma } from '@/lib/prisma';
import { upsertClayLogSchema } from '@/lib/validation/schemas';
import { parseSafePagination } from '@/lib/batch-state';
import {
  classifyDowntimeTags,
  EFFICIENCY_MAX_KG_PER_BRICK,
  EFFICIENCY_MIN_KG_PER_BRICK,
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
  const month = searchParams.get('month')?.trim();
  const paging = parseSafePagination(searchParams, {
    limitParamName: 'limit',
    defaultPageSize: 200,
    maxPageSize: 365,
  });
  if (!paging.ok) {
    return NextResponse.json({ error: paging.error }, { status: 400 });
  }
  const limit = paging.pageSize;

  const where: Prisma.DailyClayMixLogWhereInput = {};
  if (month) {
    if (!/^\d{4}-\d{2}$/.test(month)) {
      return NextResponse.json({ error: 'Invalid month filter (use YYYY-MM).' }, { status: 400 });
    }
    const [y, m] = month.split('-').map(Number);
    if (m < 1 || m > 12) {
      return NextResponse.json({ error: 'Invalid calendar month.' }, { status: 400 });
    }
    where.logDate = {
      gte: new Date(Date.UTC(y, m - 1, 1)),
      lt: new Date(Date.UTC(y, m, 1)),
    };
  }

  const logs = await prisma.dailyClayMixLog.findMany({
    where,
    orderBy: { logDate: 'desc' },
    take: limit,
    include: {
      recordedBy: { select: { id: true, fullName: true } },
    },
  });

  const latest = await prisma.dailyClayMixLog.findFirst({
    orderBy: { logDate: 'desc' },
  });

  const agg = await prisma.dailyClayMixLog.aggregate({
    _sum: {
      soakedClayKg: true,
      preparedRtpKg: true,
      reclaimedRtpKg: true,
      usedRtpKg: true,
    },
    _avg: {
      kgPerBrickEfficiency: true,
    },
    _count: { id: true },
  });

  const alertRows = logs.filter(
    (l) =>
      l.kgPerBrickEfficiency != null &&
      (l.kgPerBrickEfficiency < EFFICIENCY_MIN_KG_PER_BRICK ||
        l.kgPerBrickEfficiency > EFFICIENCY_MAX_KG_PER_BRICK)
  );

  return NextResponse.json({
    logs,
    kpis: {
      totalDaysLogged: agg._count.id,
      latestDate: latest ? formatUtcDateIso(latest.logDate) : null,
      latestRemainingRtpKg: latest?.remainingRtpKg ?? 0,
      latestSoakedBalanceKg: latest?.totalSoakedMixtureKg ?? 0,
      totalSoakedKg: Math.round((agg._sum.soakedClayKg ?? 0) * 10) / 10,
      totalPreparedRtpKg: Math.round((agg._sum.preparedRtpKg ?? 0) * 10) / 10,
      totalReclaimedRtpKg: Math.round((agg._sum.reclaimedRtpKg ?? 0) * 10) / 10,
      totalUsedRtpKg: Math.round((agg._sum.usedRtpKg ?? 0) * 10) / 10,
      avgKgPerBrick:
        agg._avg.kgPerBrickEfficiency != null
          ? Math.round(agg._avg.kgPerBrickEfficiency * 100) / 100
          : 8.0,
      efficiencyAlertCount: alertRows.length,
    },
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireApiSession(['FACULTY_RESEARCHER', 'STUDENT_TECHNICIAN']);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const parsed = upsertClayLogSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid clay mix payload' },
        { status: 400 }
      );
    }

    const logDate = normalizeUtcDate(parsed.data.logDate);
    const autoTag = classifyDowntimeTags(parsed.data.remarks).primary;
    const finalTag = parsed.data.downtimeTag !== 'NONE' ? parsed.data.downtimeTag : autoTag;

    const { refreshed, recalc, upsertedId } = await prisma.$transaction(
      async (tx) => {
        const upserted = await tx.dailyClayMixLog.upsert({
          where: { logDate },
          update: {
            availableTaguiboBags: parsed.data.availableTaguiboBags ?? null,
            availableCalapaganKg: parsed.data.availableCalapaganKg ?? null,
            availableFineSandKg: parsed.data.availableFineSandKg ?? null,
            soakedClayKg: parsed.data.soakedClayKg,
            soakedReclaimedKg: parsed.data.soakedReclaimedKg,
            preparedRtpKg: parsed.data.preparedRtpKg,
            reclaimedRtpKg: parsed.data.reclaimedRtpKg,
            usedRtpKgOverride: parsed.data.usedRtpKgOverride ?? null,
            targetSoakedKg: parsed.data.targetSoakedKg,
            targetPreparedKg: parsed.data.targetPreparedKg,
            downtimeTag: finalTag,
            remarks: parsed.data.remarks?.trim() || null,
            recordedById: auth.user.id,
          },
          create: {
            logDate,
            availableTaguiboBags: parsed.data.availableTaguiboBags ?? null,
            availableCalapaganKg: parsed.data.availableCalapaganKg ?? null,
            availableFineSandKg: parsed.data.availableFineSandKg ?? null,
            soakedClayKg: parsed.data.soakedClayKg,
            soakedReclaimedKg: parsed.data.soakedReclaimedKg,
            preparedRtpKg: parsed.data.preparedRtpKg,
            reclaimedRtpKg: parsed.data.reclaimedRtpKg,
            usedRtpKgOverride: parsed.data.usedRtpKgOverride ?? null,
            targetSoakedKg: parsed.data.targetSoakedKg,
            targetPreparedKg: parsed.data.targetPreparedKg,
            downtimeTag: finalTag,
            remarks: parsed.data.remarks?.trim() || null,
            recordedById: auth.user.id,
          },
        });

        const ledgerSummary = await recalculateFacilityLedgers(tx);
        const latestRow = await tx.dailyClayMixLog.findUnique({ where: { id: upserted.id } });
        return { refreshed: latestRow, recalc: ledgerSummary, upsertedId: upserted.id };
      },
      { timeout: 20_000 }
    );

    await recordActivity({
      userId: auth.user.id,
      action: 'CLAY_RTP_LOGGED',
      category: 'OPERATIONS',
      entityType: 'DailyClayMixLog',
      entityId: upsertedId,
      summary: `Logged clay & RTP mass-balance for ${formatUtcDateIso(logDate)}: ${parsed.data.soakedClayKg} kg soaked, ${parsed.data.preparedRtpKg} kg prepared RTP.`,
      metadata: { logDate: formatUtcDateIso(logDate), recalc },
      ipAddress: getClientIp(req),
    });

    return NextResponse.json({ log: refreshed, recalc }, { status: 201 });
  } catch (err) {
    if (err instanceof SyntaxError) {
      return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
    }
    console.error('Clay log upsert error:', err);
    return NextResponse.json({ error: 'Unable to save daily clay mix log.' }, { status: 500 });
  }
}
