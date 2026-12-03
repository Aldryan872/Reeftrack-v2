import { NextRequest, NextResponse } from 'next/server';
import { Prisma, type BatchStatus, type RuleProfileKey } from '@prisma/client';
import { BFAR_VISIBLE_STATUSES, requireApiSession } from '@/lib/rbac';
import { prisma } from '@/lib/prisma';
import {
  batchStatusSchema,
  createBatchSchema,
  ruleProfileKeySchema,
} from '@/lib/validation/schemas';
import { parseSafePagination } from '@/lib/batch-state';
import { evaluateMixture, formatMixSummary } from '@/lib/rule-engine/evaluateMixture';
import type { RuleProfileDefinition } from '@/lib/rule-engine/types';
import { getCanonicalAppOrigin, getClientIp } from '@/lib/auth';
import { recordActivity } from '@/lib/audit';

async function generateNextBatchCode(tx: Prisma.TransactionClient | typeof prisma): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `RT-${year}-`;
  const latest = await tx.batch.findFirst({
    where: { batchCode: { startsWith: prefix } },
    orderBy: { batchCode: 'desc' },
    select: { batchCode: true },
  });
  const nextSeq = latest
    ? parseInt(latest.batchCode.replace(prefix, ''), 10) + 1
    : 1;
  return `${prefix}${String(Number.isFinite(nextSeq) ? nextSeq : 1).padStart(3, '0')}`;
}

export async function GET(req: NextRequest) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const rawStatus = searchParams.get('status');
  const rawProfile = searchParams.get('profile');
  const search = searchParams.get('q')?.trim();

  let statusFilter: BatchStatus | null = null;
  if (rawStatus) {
    const parsedStatus = batchStatusSchema.safeParse(rawStatus);
    if (!parsedStatus.success) {
      return NextResponse.json({ error: 'Invalid status filter parameter.' }, { status: 400 });
    }
    statusFilter = parsedStatus.data;
  }

  let profileFilter: RuleProfileKey | null = null;
  if (rawProfile) {
    const parsedProfile = ruleProfileKeySchema.safeParse(rawProfile);
    if (!parsedProfile.success) {
      return NextResponse.json({ error: 'Invalid profile filter parameter.' }, { status: 400 });
    }
    profileFilter = parsedProfile.data;
  }

  const paging = parseSafePagination(searchParams, { defaultPageSize: 50, maxPageSize: 100 });
  if (!paging.ok) {
    return NextResponse.json({ error: paging.error }, { status: 400 });
  }
  const { page, pageSize } = paging;

  const where: Prisma.BatchWhereInput = {};

  if (auth.user.role === 'BFAR_LGU_OFFICIAL') {
    where.status =
      statusFilter && BFAR_VISIBLE_STATUSES.includes(statusFilter)
        ? statusFilter
        : { in: BFAR_VISIBLE_STATUSES };
  } else if (statusFilter) {
    where.status = statusFilter;
  }

  if (profileFilter) {
    where.profileKey = profileFilter;
  }

  if (search) {
    where.OR = [
      { batchCode: { contains: search, mode: 'insensitive' } },
      { title: { contains: search, mode: 'insensitive' } },
      { mixSummaryText: { contains: search, mode: 'insensitive' } },
    ];
  }

  const [total, batches] = await Promise.all([
    prisma.batch.count({ where }),
    prisma.batch.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        createdBy: { select: { id: true, fullName: true, role: true } },
        validatedBy: { select: { id: true, fullName: true } },
        profile: { select: { key: true, shortLabel: true, version: true } },
        deployments: {
          select: {
            id: true,
            siteName: true,
            municipality: true,
            latitude: true,
            longitude: true,
            unitsDeployed: true,
            deploymentDate: true,
          },
        },
        _count: {
          select: {
            revisions: true,
            curingLogs: true,
            qcInspections: true,
            regulatoryAudits: true,
            qrScanEvents: true,
          },
        },
      },
    }),
  ]);

  return NextResponse.json({
    batches,
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    },
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireApiSession(['FACULTY_RESEARCHER', 'STUDENT_TECHNICIAN']);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const parsed = createBatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid batch payload' },
        { status: 400 }
      );
    }

    const dbProfile = await prisma.mixtureRuleProfile.findUnique({
      where: { key: parsed.data.profileKey },
    });
    if (!dbProfile) {
      return NextResponse.json(
        { error: 'Selected clay mixture rule profile does not exist.' },
        { status: 400 }
      );
    }

    const evaluation = evaluateMixture(
      parsed.data.inputs,
      dbProfile.rulesJson as unknown as RuleProfileDefinition
    );

    const appUrl = getCanonicalAppOrigin(req);
    const isFaculty = auth.user.role === 'FACULTY_RESEARCHER';
    const initialStatus: BatchStatus = isFaculty ? 'CURING' : 'DRAFT_PENDING_REVIEW';

    let createdBatch = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        createdBatch = await prisma.$transaction(async (tx) => {
          const batchCode = await generateNextBatchCode(tx);
          return tx.batch.create({
            data: {
              batchCode,
              title: parsed.data.title.trim(),
              profileId: dbProfile.id,
              profileKey: dbProfile.key,
              status: initialStatus,
              totalUnits: parsed.data.totalUnits,
              deployedUnits: 0,
              kilnType: parsed.data.kilnType ?? null,
              sikaReadyUnits: parsed.data.sikaReadyUnits ?? 0,
              activeRevisionNumber: 1,
              latestMixScore: evaluation.totalScore,
              latestSuitability: evaluation.suitability,
              mixSummaryText: formatMixSummary(parsed.data.inputs, dbProfile.key),
              qrPayloadUrl: `${appUrl}/scan/${batchCode}`,
              notes: parsed.data.notes?.trim() || null,
              createdById: auth.user.id,
              validatedById: isFaculty ? auth.user.id : null,
              validatedAt: isFaculty ? new Date() : null,
              revisions: {
                create: {
                  revisionNumber: 1,
                  inputsJson: parsed.data.inputs as Prisma.InputJsonValue,
                  evaluationJson: evaluation as unknown as Prisma.InputJsonValue,
                  score: evaluation.totalScore,
                  suitability: evaluation.suitability,
                  ruleProfileVersion: dbProfile.version,
                  createdById: auth.user.id,
                },
              },
              curingLogs: isFaculty
                ? {
                    create: {
                      stage: 'MIXING',
                      dayNumber: 0,
                      moistureOrTempNotes: `Initial ${dbProfile.shortLabel} batch mixed and logged by ${auth.user.fullName}.`,
                      recordedById: auth.user.id,
                    },
                  }
                : undefined,
            },
            include: {
              revisions: true,
              profile: true,
            },
          });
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

    if (!createdBatch) {
      return NextResponse.json(
        { error: 'Unable to allocate unique batch code.' },
        { status: 409 }
      );
    }

    await recordActivity({
      userId: auth.user.id,
      action: 'BATCH_CREATED',
      category: 'CATALOG',
      entityType: 'Batch',
      entityId: createdBatch.id,
      summary: `Created batch ${createdBatch.batchCode} (${dbProfile.shortLabel}, Score ${evaluation.totalScore}/100 ${evaluation.suitability}, Status: ${initialStatus}).`,
      metadata: { batchCode: createdBatch.batchCode, score: evaluation.totalScore },
      ipAddress: getClientIp(req),
    });

    return NextResponse.json({ batch: createdBatch, evaluation }, { status: 201 });
  } catch (err) {
    if (err instanceof SyntaxError) {
      return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
    }
    console.error('Create batch error:', err);
    return NextResponse.json({ error: 'Unable to create production batch.' }, { status: 500 });
  }
}
