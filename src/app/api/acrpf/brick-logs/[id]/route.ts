import { NextRequest, NextResponse } from 'next/server';
import type { Prisma } from '@prisma/client';
import { requireApiSession } from '@/lib/rbac';
import { prisma } from '@/lib/prisma';
import { upsertBrickLogSchema } from '@/lib/validation/schemas';
import {
  formatUtcDateIso,
  recalculateFacilityLedgers,
} from '@/lib/acrpf/ledgerMath';
import { recordActivity } from '@/lib/audit';
import { getClientIp } from '@/lib/auth';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiSession(['FACULTY_RESEARCHER']);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const existing = await prisma.dailyBrickLog.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: 'Daily brick log not found.' }, { status: 404 });
  }

  try {
    const body = await req.json();
    const parsed = upsertBrickLogSchema.partial().safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid update payload' },
        { status: 400 }
      );
    }

    await prisma.dailyBrickLog.update({
      where: { id },
      data: {
        newlyPrinted: parsed.data.newlyPrinted ?? existing.newlyPrinted,
        miniBricksPrinted: parsed.data.miniBricksPrinted ?? existing.miniBricksPrinted,
        loadedToKiln: parsed.data.loadedToKiln ?? existing.loadedToKiln,
        reclaimedNewlyPrinted:
          parsed.data.reclaimedNewlyPrinted ?? existing.reclaimedNewlyPrinted,
        reclaimedAirDried: parsed.data.reclaimedAirDried ?? existing.reclaimedAirDried,
        preFilledSikaAvailable:
          parsed.data.preFilledSikaAvailable ?? existing.preFilledSikaAvailable,
        deployedOrDelivered: parsed.data.deployedOrDelivered ?? existing.deployedOrDelivered,
        crackedOrDamaged: parsed.data.crackedOrDamaged ?? existing.crackedOrDamaged,
        dailyTarget: parsed.data.dailyTarget ?? existing.dailyTarget,
        actualCountAirDried:
          parsed.data.actualCountAirDried !== undefined
            ? parsed.data.actualCountAirDried
            : existing.actualCountAirDried,
        actualCountFired:
          parsed.data.actualCountFired !== undefined
            ? parsed.data.actualCountFired
            : existing.actualCountFired,
        downtimeTag: parsed.data.downtimeTag ?? existing.downtimeTag,
        secondaryTagsJson:
          parsed.data.secondaryTags !== undefined
            ? (parsed.data.secondaryTags as Prisma.InputJsonValue)
            : (existing.secondaryTagsJson as Prisma.InputJsonValue),
        remarks:
          parsed.data.remarks !== undefined
            ? parsed.data.remarks?.trim() || null
            : existing.remarks,
      },
    });

    const recalc = await recalculateFacilityLedgers(prisma);
    const updated = await prisma.dailyBrickLog.findUnique({ where: { id } });

    await recordActivity({
      userId: auth.user.id,
      action: 'BRICK_LEDGER_UPDATED',
      category: 'OPERATIONS',
      entityType: 'DailyBrickLog',
      entityId: id,
      summary: `Updated brick ledger row for ${formatUtcDateIso(existing.logDate)} and recalculated running balances.`,
      ipAddress: getClientIp(req),
    });

    return NextResponse.json({ log: updated, recalc });
  } catch (err) {
    console.error('Brick log update error:', err);
    return NextResponse.json({ error: 'Unable to update brick log.' }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiSession(['FACULTY_RESEARCHER']);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const existing = await prisma.dailyBrickLog.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: 'Daily brick log not found.' }, { status: 404 });
  }

  await prisma.dailyBrickLog.delete({ where: { id } });
  const recalc = await recalculateFacilityLedgers(prisma);

  await recordActivity({
    userId: auth.user.id,
    action: 'BRICK_LEDGER_DELETED',
    category: 'OPERATIONS',
    entityType: 'DailyBrickLog',
    entityId: id,
    summary: `Removed brick ledger entry for ${formatUtcDateIso(existing.logDate)} and recalculated running stock.`,
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ deleted: true, recalc });
}
