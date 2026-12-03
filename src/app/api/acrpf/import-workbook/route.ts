import { NextRequest, NextResponse } from 'next/server';
import type { Prisma } from '@prisma/client';
import { requireApiSession } from '@/lib/rbac';
import { prisma } from '@/lib/prisma';
import { parseAcrpfWorkbookBuffer } from '@/lib/acrpf/parseWorkbook';
import {
  normalizeUtcDate,
  recalculateFacilityLedgers,
} from '@/lib/acrpf/ledgerMath';
import { recordActivity } from '@/lib/audit';
import { getClientIp } from '@/lib/auth';

const MAX_WORKBOOK_BYTES = 10 * 1024 * 1024; // 10 MB

export async function POST(req: NextRequest) {
  const auth = await requireApiSession(['FACULTY_RESEARCHER']);
  if (!auth.ok) return auth.response;

  try {
    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    const mode = String(formData.get('mode') || 'preview');

    if (!file) {
      return NextResponse.json({ error: 'Upload an ACRPF .xlsx workbook file.' }, { status: 400 });
    }
    if (file.size <= 0 || file.size > MAX_WORKBOOK_BYTES) {
      return NextResponse.json(
        { error: 'Workbook file must be non-empty and under 10 MB.' },
        { status: 400 }
      );
    }
    if (!file.name.toLowerCase().endsWith('.xlsx')) {
      return NextResponse.json(
        { error: 'Please upload the DOrSU ACRPF Excel workbook (.xlsx format).' },
        { status: 400 }
      );
    }

    const arrayBuf = await file.arrayBuffer();
    const parsed = await parseAcrpfWorkbookBuffer(arrayBuf);

    if (mode !== 'commit') {
      return NextResponse.json({
        mode: 'preview',
        fileName: file.name,
        sheetsFound: parsed.sheetsFound,
        summary: parsed.summary,
        repairs: parsed.repairs,
        sampleBricks: parsed.brickLogs.slice(-8),
        sampleClay: parsed.clayLogs.slice(-6),
        sampleKilns: parsed.kilnRuns.slice(-6),
      });
    }

    const txSummary = await prisma.$transaction(
      async (tx) => {
        let bricksUpserted = 0;
        for (const b of parsed.brickLogs) {
          const logDate = normalizeUtcDate(b.logDate);
          await tx.dailyBrickLog.upsert({
            where: { logDate },
            update: {
              newlyPrinted: b.newlyPrinted,
              miniBricksPrinted: b.miniBricksPrinted,
              loadedToKiln: b.loadedToKiln,
              reclaimedNewlyPrinted: b.reclaimedNewlyPrinted,
              reclaimedAirDried: b.reclaimedAirDried,
              preFilledSikaAvailable: b.preFilledSikaAvailable,
              deployedOrDelivered: b.deployedOrDelivered,
              crackedOrDamaged: b.crackedOrDamaged,
              dailyTarget: b.dailyTarget,
              actualCountAirDried: b.actualCountAirDried,
              actualCountFired: b.actualCountFired,
              downtimeTag: b.downtimeTag,
              secondaryTagsJson: b.secondaryTags as Prisma.InputJsonValue,
              remarks: b.remarks,
            },
            create: {
              logDate,
              newlyPrinted: b.newlyPrinted,
              miniBricksPrinted: b.miniBricksPrinted,
              loadedToKiln: b.loadedToKiln,
              reclaimedNewlyPrinted: b.reclaimedNewlyPrinted,
              reclaimedAirDried: b.reclaimedAirDried,
              preFilledSikaAvailable: b.preFilledSikaAvailable,
              deployedOrDelivered: b.deployedOrDelivered,
              crackedOrDamaged: b.crackedOrDamaged,
              dailyTarget: b.dailyTarget,
              openingAirDried: b.openingAirDried,
              openingFired: b.openingFired,
              actualCountAirDried: b.actualCountAirDried,
              actualCountFired: b.actualCountFired,
              downtimeTag: b.downtimeTag,
              secondaryTagsJson: b.secondaryTags as Prisma.InputJsonValue,
              remarks: b.remarks,
              recordedById: auth.user.id,
            },
          });
          bricksUpserted += 1;
        }

        let clayUpserted = 0;
        for (const c of parsed.clayLogs) {
          const logDate = normalizeUtcDate(c.logDate);
          await tx.dailyClayMixLog.upsert({
            where: { logDate },
            update: {
              availableTaguiboBags: c.availableTaguiboBags,
              availableCalapaganKg: c.availableCalapaganKg,
              availableFineSandKg: c.availableFineSandKg,
              soakedClayKg: c.soakedClayKg,
              soakedReclaimedKg: c.soakedReclaimedKg,
              preparedRtpKg: c.preparedRtpKg,
              reclaimedRtpKg: c.reclaimedRtpKg,
              usedRtpKgOverride: c.usedRtpKgOverride,
              targetSoakedKg: c.targetSoakedKg,
              targetPreparedKg: c.targetPreparedKg,
              downtimeTag: c.downtimeTag,
              remarks: c.remarks,
            },
            create: {
              logDate,
              availableTaguiboBags: c.availableTaguiboBags,
              availableCalapaganKg: c.availableCalapaganKg,
              availableFineSandKg: c.availableFineSandKg,
              soakedClayKg: c.soakedClayKg,
              soakedReclaimedKg: c.soakedReclaimedKg,
              preparedRtpKg: c.preparedRtpKg,
              reclaimedRtpKg: c.reclaimedRtpKg,
              usedRtpKgOverride: c.usedRtpKgOverride,
              targetSoakedKg: c.targetSoakedKg,
              targetPreparedKg: c.targetPreparedKg,
              downtimeTag: c.downtimeTag,
              remarks: c.remarks,
              recordedById: auth.user.id,
            },
          });
          clayUpserted += 1;
        }

        let kilnsUpserted = 0;
        for (const k of parsed.kilnRuns) {
          await tx.kilnFiringRun.upsert({
            where: { firingCode: k.firingCode },
            update: {
              bricksLoaded: k.bricksLoaded,
              goodBricks: k.goodBricks,
              hairlineCracks: k.hairlineCracks,
              majorCracks: k.majorCracks,
              overBurntCount: k.overBurntCount,
              accidentalDamage: k.accidentalDamage,
              peakTempC: k.peakTempC,
              firingHours: k.firingHours,
              firingCurveNotes: k.firingCurveNotes,
            },
            create: {
              firingCode: k.firingCode,
              firingDate: normalizeUtcDate(k.firingDate),
              kilnType: k.kilnType,
              bricksLoaded: k.bricksLoaded,
              goodBricks: k.goodBricks,
              hairlineCracks: k.hairlineCracks,
              majorCracks: k.majorCracks,
              overBurntCount: k.overBurntCount,
              accidentalDamage: k.accidentalDamage,
              peakTempC: k.peakTempC,
              firingHours: k.firingHours,
              sikaPreFilledCount: k.sikaPreFilledCount,
              firingCurveNotes: k.firingCurveNotes,
              recordedById: auth.user.id,
            },
          });
          kilnsUpserted += 1;
        }

        const recalc = await recalculateFacilityLedgers(tx);
        return { bricksUpserted, clayUpserted, kilnsUpserted, recalc };
      },
      { timeout: 30_000 }
    );

    await recordActivity({
      userId: auth.user.id,
      action: 'ACRPF_WORKBOOK_IMPORTED',
      category: 'OPERATIONS',
      entityType: 'DailyBrickLog',
      summary: `Imported ${file.name}: ${txSummary.bricksUpserted} brick days, ${txSummary.clayUpserted} clay RTP days, ${txSummary.kilnsUpserted} kiln runs (${parsed.repairs.length} Excel anomalies auto-repaired).`,
      metadata: {
        fileName: file.name,
        repairs: parsed.repairs.length,
        recalc: txSummary.recalc,
      },
      ipAddress: getClientIp(req),
    });

    return NextResponse.json({
      mode: 'commit',
      fileName: file.name,
      imported: {
        bricksUpserted: txSummary.bricksUpserted,
        clayUpserted: txSummary.clayUpserted,
        kilnsUpserted: txSummary.kilnsUpserted,
        repairsApplied: parsed.repairs.length,
      },
      recalc: txSummary.recalc,
    });
  } catch (err) {
    console.error('ACRPF workbook import error:', err);
    return NextResponse.json(
      { error: 'Unable to parse ACRPF workbook. Verify it is a valid .xlsx file.' },
      { status: 400 }
    );
  }
}
