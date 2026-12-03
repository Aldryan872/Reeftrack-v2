import { NextRequest, NextResponse } from 'next/server';
import { Prisma, type KilnType } from '@prisma/client';
import { requireApiSession } from '@/lib/rbac';
import { prisma } from '@/lib/prisma';
import { createKilnRunSchema, kilnTypeSchema } from '@/lib/validation/schemas';
import { DEFAULT_MIXTURE_INPUTS } from '@/lib/rule-engine/defaults';
import { evaluateMixture, formatMixSummary } from '@/lib/rule-engine/evaluateMixture';
import type { RuleProfileDefinition } from '@/lib/rule-engine/types';
import { formatUtcDateIso, normalizeUtcDate } from '@/lib/acrpf/ledgerMath';
import { recordActivity } from '@/lib/audit';
import { getCanonicalAppOrigin, getClientIp } from '@/lib/auth';

async function generateNextFiringCode(
  tx: Prisma.TransactionClient,
  kilnType: KilnType,
  year: number
): Promise<string> {
  const prefix = kilnType === 'CHINA_LARGE' ? `RT-CHINA-${year}-` : `RT-REYES-${year}-`;
  const latest = await tx.kilnFiringRun.findFirst({
    where: { firingCode: { startsWith: prefix } },
    orderBy: { firingCode: 'desc' },
    select: { firingCode: true },
  });
  const nextSeq = latest ? parseInt(latest.firingCode.replace(prefix, ''), 10) + 1 : 1;
  return `${prefix}${String(Number.isFinite(nextSeq) ? nextSeq : 1).padStart(3, '0')}`;
}

export async function GET(req: NextRequest) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const rawKilnType = searchParams.get('kilnType');
  let kilnType: KilnType | undefined;
  if (rawKilnType) {
    const parsedType = kilnTypeSchema.safeParse(rawKilnType);
    if (!parsedType.success) {
      return NextResponse.json({ error: 'Invalid kilnType query filter.' }, { status: 400 });
    }
    kilnType = parsedType.data;
  }

  const runs = await prisma.kilnFiringRun.findMany({
    where: kilnType ? { kilnType } : undefined,
    orderBy: [{ firingDate: 'desc' }, { createdAt: 'desc' }],
    include: {
      batch: {
        select: {
          id: true,
          batchCode: true,
          title: true,
          status: true,
          totalUnits: true,
          deployedUnits: true,
          sikaReadyUnits: true,
          latestMixScore: true,
          qrPayloadUrl: true,
        },
      },
      recordedBy: { select: { id: true, fullName: true } },
    },
  });

  const summarize = (type: KilnType) => {
    const subset = runs.filter((r) => r.kilnType === type);
    const loaded = subset.reduce((s, r) => s + r.bricksLoaded, 0);
    const good = subset.reduce((s, r) => s + r.goodBricks, 0);
    const hairline = subset.reduce((s, r) => s + r.hairlineCracks, 0);
    const major = subset.reduce((s, r) => s + r.majorCracks, 0);
    const overBurnt = subset.reduce((s, r) => s + r.overBurntCount, 0);
    const accidental = subset.reduce((s, r) => s + r.accidentalDamage, 0);
    const sika = subset.reduce((s, r) => s + r.sikaPreFilledCount, 0);
    return {
      runs: subset.length,
      totalLoaded: loaded,
      totalGood: good,
      hairlineCracks: hairline,
      majorCracks: major,
      overBurntCount: overBurnt,
      accidentalDamage: accidental,
      sikaPreFilledCount: sika,
      yieldPct: loaded > 0 ? Math.round((good / loaded) * 1000) / 10 : 0,
      defectRatePct: loaded > 0 ? Math.round(((loaded - good) / loaded) * 1000) / 10 : 0,
      avgLoadPerRun: subset.length > 0 ? Math.round((loaded / subset.length) * 10) / 10 : 0,
    };
  };

  return NextResponse.json({
    runs,
    comparison: {
      REYES_SMALL: summarize('REYES_SMALL'),
      CHINA_LARGE: summarize('CHINA_LARGE'),
    },
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireApiSession(['FACULTY_RESEARCHER', 'STUDENT_TECHNICIAN']);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const parsed = createKilnRunSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid kiln firing run payload' },
        { status: 400 }
      );
    }

    const firingDate = normalizeUtcDate(parsed.data.firingDate);
    const year = firingDate.getUTCFullYear();
    const defectsTotal =
      parsed.data.hairlineCracks +
      parsed.data.majorCracks +
      parsed.data.overBurntCount +
      parsed.data.accidentalDamage;
    const goodBricks =
      parsed.data.goodBricks !== undefined
        ? Math.min(parsed.data.bricksLoaded, parsed.data.goodBricks)
        : Math.max(0, parsed.data.bricksLoaded - defectsTotal);

    const appUrl = getCanonicalAppOrigin(req);
    const isFaculty = auth.user.role === 'FACULTY_RESEARCHER';
    const kilnLabel =
      parsed.data.kilnType === 'CHINA_LARGE' ? 'China Kiln (Large)' : 'Reyes Kiln (Small)';

    let txOutcome: {
      run: Awaited<ReturnType<typeof prisma.kilnFiringRun.create>>;
      createdBatch: Awaited<ReturnType<typeof prisma.batch.create>> | null;
      firingCode: string;
      batchId: string | null;
    } | null = null;

    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        txOutcome = await prisma.$transaction(async (tx) => {
          const firingCode = await generateNextFiringCode(tx, parsed.data.kilnType, year);
          let batchId: string | null = parsed.data.existingBatchId || null;
          let createdBatch = null;

          if (!batchId && parsed.data.autoCreateQrBatch) {
            const terracottaProfile = await tx.mixtureRuleProfile.findUnique({
              where: { key: 'TERRACOTTA_KILN' },
            });

            if (terracottaProfile) {
              const inputs = {
                ...DEFAULT_MIXTURE_INPUTS.TERRACOTTA_KILN,
                kilnPeakTempC: parsed.data.peakTempC,
                firingDurationHours: parsed.data.firingHours,
              };
              const evalResult = evaluateMixture(
                inputs,
                terracottaProfile.rulesJson as unknown as RuleProfileDefinition
              );

              createdBatch = await tx.batch.create({
                data: {
                  batchCode: firingCode,
                  title: `${kilnLabel} Firing Lot — ${formatUtcDateIso(firingDate)}`,
                  profileId: terracottaProfile.id,
                  profileKey: 'TERRACOTTA_KILN',
                  kilnType: parsed.data.kilnType,
                  sikaReadyUnits: parsed.data.sikaPreFilledCount,
                  status: isFaculty ? 'VALIDATED_READY' : 'QC_INSPECTION',
                  totalUnits: Math.max(1, goodBricks),
                  deployedUnits: 0,
                  activeRevisionNumber: 1,
                  latestMixScore: evalResult.totalScore,
                  latestSuitability: evalResult.suitability,
                  mixSummaryText: formatMixSummary(inputs, 'TERRACOTTA_KILN'),
                  qrPayloadUrl: `${appUrl}/scan/${firingCode}`,
                  notes:
                    parsed.data.firingCurveNotes?.trim() ||
                    `${kilnLabel}: ${parsed.data.bricksLoaded} loaded → ${goodBricks} usable fired (${parsed.data.peakTempC} °C / ${parsed.data.firingHours} hrs).`,
                  createdById: auth.user.id,
                  validatedById: isFaculty ? auth.user.id : null,
                  validatedAt: isFaculty ? new Date() : null,
                  revisions: {
                    create: {
                      revisionNumber: 1,
                      inputsJson: inputs as Prisma.InputJsonValue,
                      evaluationJson: evalResult as unknown as Prisma.InputJsonValue,
                      score: evalResult.totalScore,
                      suitability: evalResult.suitability,
                      ruleProfileVersion: terracottaProfile.version,
                      createdById: auth.user.id,
                    },
                  },
                  curingLogs: {
                    create: {
                      stage: 'KILN_FIRING',
                      dayNumber: 7,
                      moistureOrTempNotes: `${kilnLabel} run ${firingCode}: ${parsed.data.bricksLoaded} loaded, ${goodBricks} good, ${defectsTotal} defects @ ${parsed.data.peakTempC} °C for ${parsed.data.firingHours} hrs.`,
                      recordedById: auth.user.id,
                    },
                  },
                },
              });
              batchId = createdBatch.id;
            }
          }

          const run = await tx.kilnFiringRun.create({
            data: {
              firingCode,
              firingDate,
              kilnType: parsed.data.kilnType,
              bricksLoaded: parsed.data.bricksLoaded,
              goodBricks,
              hairlineCracks: parsed.data.hairlineCracks,
              majorCracks: parsed.data.majorCracks,
              overBurntCount: parsed.data.overBurntCount,
              accidentalDamage: parsed.data.accidentalDamage,
              peakTempC: parsed.data.peakTempC,
              firingHours: parsed.data.firingHours,
              sikaPreFilledCount: parsed.data.sikaPreFilledCount,
              firingCurveNotes: parsed.data.firingCurveNotes?.trim() || null,
              batchId,
              recordedById: auth.user.id,
            },
            include: {
              batch: {
                select: {
                  id: true,
                  batchCode: true,
                  title: true,
                  status: true,
                  qrPayloadUrl: true,
                  sikaReadyUnits: true,
                },
              },
            },
          });

          return { run, createdBatch, firingCode, batchId };
        });
        break;
      } catch (e) {
        if (
          e instanceof Prisma.PrismaClientKnownRequestError &&
          e.code === 'P2002' &&
          attempt < 2
        ) {
          continue;
        }
        throw e;
      }
    }

    if (!txOutcome) {
      return NextResponse.json(
        { error: 'Unable to allocate unique kiln firing lot code.' },
        { status: 409 }
      );
    }

    await recordActivity({
      userId: auth.user.id,
      action: 'KILN_RUN_LOGGED',
      category: 'OPERATIONS',
      entityType: 'KilnFiringRun',
      entityId: txOutcome.run.id,
      summary: `Logged ${parsed.data.kilnType === 'CHINA_LARGE' ? 'China Kiln' : 'Reyes Kiln'} run ${txOutcome.firingCode} (${parsed.data.bricksLoaded} loaded → ${goodBricks} good @ ${parsed.data.peakTempC} °C / ${parsed.data.firingHours}h)${txOutcome.createdBatch ? ' & generated QR Batch' : ''}.`,
      metadata: {
        firingCode: txOutcome.firingCode,
        kilnType: parsed.data.kilnType,
        batchId: txOutcome.batchId,
      },
      ipAddress: getClientIp(req),
    });

    return NextResponse.json(
      { run: txOutcome.run, batch: txOutcome.createdBatch },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof SyntaxError) {
      return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
    }
    console.error('Create kiln run error:', err);
    return NextResponse.json({ error: 'Unable to log kiln firing run.' }, { status: 500 });
  }
}
