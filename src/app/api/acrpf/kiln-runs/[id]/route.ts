import { NextRequest, NextResponse } from 'next/server';
import { requireApiSession } from '@/lib/rbac';
import { prisma } from '@/lib/prisma';
import { updateKilnRunSchema } from '@/lib/validation/schemas';
import { recordActivity } from '@/lib/audit';
import { getClientIp } from '@/lib/auth';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiSession(['FACULTY_RESEARCHER', 'STUDENT_TECHNICIAN']);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;

  try {
    const body = await req.json();
    const parsed = updateKilnRunSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid kiln update payload' },
        { status: 400 }
      );
    }

    const txResult = await prisma.$transaction(async (tx) => {
      const existing = await tx.kilnFiringRun.findUnique({
        where: { id },
        include: { batch: { select: { id: true, deployedUnits: true, status: true } } },
      });
      if (!existing) {
        return { error: 'Kiln firing run not found.', status: 404 as const };
      }

      const hairline = parsed.data.hairlineCracks ?? existing.hairlineCracks;
      const major = parsed.data.majorCracks ?? existing.majorCracks;
      const overBurnt = parsed.data.overBurntCount ?? existing.overBurntCount;
      const accidental = parsed.data.accidentalDamage ?? existing.accidentalDamage;

      if (hairline + major + overBurnt + accidental > existing.bricksLoaded) {
        return {
          error: 'Total defects cannot exceed bricks loaded in this kiln run.',
          status: 400 as const,
        };
      }

      const goodBricks =
        parsed.data.goodBricks !== undefined
          ? Math.min(existing.bricksLoaded, parsed.data.goodBricks)
          : Math.max(0, existing.bricksLoaded - (hairline + major + overBurnt + accidental));

      const sika = parsed.data.sikaPreFilledCount ?? existing.sikaPreFilledCount;
      if (sika > existing.bricksLoaded) {
        return {
          error: 'Sika pre-filled count cannot exceed bricks loaded.',
          status: 400 as const,
        };
      }

      const nextBatchUnits = Math.max(1, goodBricks);
      if (existing.batch && nextBatchUnits < existing.batch.deployedUnits) {
        return {
          error: `Cannot reduce usable units (${nextBatchUnits}) below already-deployed units (${existing.batch.deployedUnits}) on linked batch.`,
          status: 400 as const,
        };
      }

      const updated = await tx.kilnFiringRun.update({
        where: { id },
        data: {
          goodBricks,
          hairlineCracks: hairline,
          majorCracks: major,
          overBurntCount: overBurnt,
          accidentalDamage: accidental,
          peakTempC: parsed.data.peakTempC ?? existing.peakTempC,
          firingHours: parsed.data.firingHours ?? existing.firingHours,
          sikaPreFilledCount: sika,
          firingCurveNotes:
            parsed.data.firingCurveNotes !== undefined
              ? parsed.data.firingCurveNotes?.trim() || null
              : existing.firingCurveNotes,
        },
        include: {
          batch: {
            select: {
              id: true,
              batchCode: true,
              status: true,
              sikaReadyUnits: true,
            },
          },
        },
      });

      if (existing.batchId) {
        await tx.batch.update({
          where: { id: existing.batchId },
          data: {
            totalUnits: nextBatchUnits,
            sikaReadyUnits: sika,
          },
        });
      }

      return { updated, firingCode: existing.firingCode, goodBricks, hairline, major, sika, status: 200 as const };
    });

    if ('error' in txResult) {
      return NextResponse.json({ error: txResult.error }, { status: txResult.status });
    }

    await recordActivity({
      userId: auth.user.id,
      action: 'KILN_RUN_UPDATED',
      category: 'OPERATIONS',
      entityType: 'KilnFiringRun',
      entityId: id,
      summary: `Updated kiln lot ${txResult.firingCode}: ${txResult.goodBricks} good, ${txResult.hairline} hairline, ${txResult.major} major cracks, ${txResult.sika} Sika-ready.`,
      ipAddress: getClientIp(req),
    });

    return NextResponse.json({ run: txResult.updated });
  } catch (err) {
    if (err instanceof SyntaxError) {
      return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
    }
    console.error('Update kiln run error:', err);
    return NextResponse.json({ error: 'Unable to update kiln firing run.' }, { status: 500 });
  }
}
