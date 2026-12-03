import { NextRequest, NextResponse } from 'next/server';
import { requireApiSession } from '@/lib/rbac';
import { prisma } from '@/lib/prisma';
import { createPhysicalAuditSchema } from '@/lib/validation/schemas';
import {
  formatUtcDateIso,
  normalizeUtcDate,
  recalculateFacilityLedgers,
} from '@/lib/acrpf/ledgerMath';
import { recordActivity } from '@/lib/audit';
import { getClientIp } from '@/lib/auth';

export async function GET() {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;

  const audits = await prisma.physicalInventoryAudit.findMany({
    orderBy: { auditDate: 'desc' },
    include: {
      recordedBy: { select: { id: true, fullName: true } },
    },
  });

  return NextResponse.json({ audits });
}

export async function POST(req: NextRequest) {
  const auth = await requireApiSession(['FACULTY_RESEARCHER']);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const parsed = createPhysicalAuditSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid physical audit payload' },
        { status: 400 }
      );
    }

    const auditDate = normalizeUtcDate(parsed.data.auditDate);
    const firedTotalCount =
      parsed.data.goodWithoutSika +
      parsed.data.goodWithSika +
      parsed.data.crackedCount +
      parsed.data.porosityTestingCount +
      parsed.data.displayCount;

    const { audit, recalc, airDriedVariance, firedVariance } = await prisma.$transaction(
      async (tx) => {
        const nearestLedger = await tx.dailyBrickLog.findFirst({
          where: { logDate: { lte: auditDate } },
          orderBy: { logDate: 'desc' },
        });

        const ledgerAirDriedSnapshot = nearestLedger?.totalAirDried ?? 0;
        const ledgerFiredSnapshot = nearestLedger?.totalFiredUsable ?? 0;
        const airVar = parsed.data.airDriedCount - ledgerAirDriedSnapshot;
        const firedVar = firedTotalCount - ledgerFiredSnapshot;

        const createdAudit = await tx.physicalInventoryAudit.create({
          data: {
            auditDate,
            airDriedCount: parsed.data.airDriedCount,
            firedTotalCount,
            goodWithoutSika: parsed.data.goodWithoutSika,
            goodWithSika: parsed.data.goodWithSika,
            crackedCount: parsed.data.crackedCount,
            porosityTestingCount: parsed.data.porosityTestingCount,
            displayCount: parsed.data.displayCount,
            testedDestroyedCount: parsed.data.testedDestroyedCount,
            unreturnedCount: parsed.data.unreturnedCount,
            oldModelCount: parsed.data.oldModelCount,
            ledgerAirDriedSnapshot,
            ledgerFiredSnapshot,
            airDriedVariance: airVar,
            firedVariance: firedVar,
            appliedAsBaseline: parsed.data.appliedAsBaseline,
            notes: parsed.data.notes?.trim() || null,
            recordedById: auth.user.id,
          },
          include: {
            recordedBy: { select: { id: true, fullName: true } },
          },
        });

        let ledgerSummary = null;
        if (parsed.data.appliedAsBaseline) {
          await tx.dailyBrickLog.upsert({
            where: { logDate: auditDate },
            update: {
              actualCountAirDried: parsed.data.airDriedCount,
              actualCountFired: firedTotalCount,
              preFilledSikaAvailable: parsed.data.goodWithSika,
            },
            create: {
              logDate: auditDate,
              actualCountAirDried: parsed.data.airDriedCount,
              actualCountFired: firedTotalCount,
              preFilledSikaAvailable: parsed.data.goodWithSika,
              dailyTarget: 20,
              remarks: `Physical audit baseline reconciled: ${parsed.data.airDriedCount} air dried / ${firedTotalCount} fired.`,
              recordedById: auth.user.id,
            },
          });
          ledgerSummary = await recalculateFacilityLedgers(tx);
        }

        return {
          audit: createdAudit,
          recalc: ledgerSummary,
          airDriedVariance: airVar,
          firedVariance: firedVar,
        };
      },
      { timeout: 20_000 }
    );

    await recordActivity({
      userId: auth.user.id,
      action: 'PHYSICAL_INVENTORY_AUDIT',
      category: 'OPERATIONS',
      entityType: 'PhysicalInventoryAudit',
      entityId: audit.id,
      summary: `Recorded physical count on ${formatUtcDateIso(auditDate)}: ${parsed.data.airDriedCount} air-dried (Δ ${airDriedVariance}), ${firedTotalCount} fired (Δ ${firedVariance}).`,
      metadata: {
        auditDate: formatUtcDateIso(auditDate),
        appliedAsBaseline: parsed.data.appliedAsBaseline,
      },
      ipAddress: getClientIp(req),
    });

    return NextResponse.json({ audit, recalc }, { status: 201 });
  } catch (err) {
    if (err instanceof SyntaxError) {
      return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
    }
    console.error('Physical audit creation error:', err);
    return NextResponse.json(
      { error: 'Unable to record physical inventory audit.' },
      { status: 500 }
    );
  }
}
