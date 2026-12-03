import { NextRequest, NextResponse } from 'next/server';
import type { Prisma } from '@prisma/client';
import { requireApiSession } from '@/lib/rbac';
import { prisma } from '@/lib/prisma';
import { reviseMixtureSchema } from '@/lib/validation/schemas';
import { REVISABLE_STATUSES, safeDecodeUriComponent } from '@/lib/batch-state';
import { evaluateMixture, formatMixSummary } from '@/lib/rule-engine/evaluateMixture';
import type { RuleProfileDefinition } from '@/lib/rule-engine/types';
import { getClientIp } from '@/lib/auth';
import { recordActivity } from '@/lib/audit';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ codeOrId: string }> }
) {
  const auth = await requireApiSession(['FACULTY_RESEARCHER', 'STUDENT_TECHNICIAN']);
  if (!auth.ok) return auth.response;

  try {
    const { codeOrId } = await context.params;
    const normalized = safeDecodeUriComponent(codeOrId);
    if (!normalized) {
      return NextResponse.json({ error: 'Invalid batch code parameter.' }, { status: 400 });
    }

    const body = await req.json();
    const parsed = reviseMixtureSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid revision payload' },
        { status: 400 }
      );
    }

    const txResult = await prisma.$transaction(async (tx) => {
      const batch = await tx.batch.findFirst({
        where: {
          OR: [
            { id: normalized },
            { batchCode: { equals: normalized, mode: 'insensitive' } },
          ],
        },
        include: { profile: true },
      });
      if (!batch) {
        return { error: 'Batch not found.', status: 404 as const };
      }

      if (!REVISABLE_STATUSES.has(batch.status)) {
        return {
          error: `Cannot revise mixture once a batch is validated, deployed, or archived (current status: ${batch.status}).`,
          status: 400 as const,
        };
      }

      const evaluation = evaluateMixture(
        parsed.data.inputs,
        batch.profile.rulesJson as unknown as RuleProfileDefinition
      );
      const nextRevisionNumber = batch.activeRevisionNumber + 1;
      const nextStatus =
        auth.user.role === 'FACULTY_RESEARCHER' ? 'CURING' : 'DRAFT_PENDING_REVIEW';

      const revision = await tx.mixtureRevision.create({
        data: {
          batchId: batch.id,
          revisionNumber: nextRevisionNumber,
          inputsJson: parsed.data.inputs as Prisma.InputJsonValue,
          evaluationJson: evaluation as unknown as Prisma.InputJsonValue,
          score: evaluation.totalScore,
          suitability: evaluation.suitability,
          ruleProfileVersion: batch.profile.version,
          reasonForRevision: parsed.data.reasonForRevision.trim(),
          createdById: auth.user.id,
        },
      });

      const updatedBatch = await tx.batch.update({
        where: { id: batch.id },
        data: {
          activeRevisionNumber: nextRevisionNumber,
          latestMixScore: evaluation.totalScore,
          latestSuitability: evaluation.suitability,
          mixSummaryText: formatMixSummary(parsed.data.inputs, batch.profileKey),
          status: nextStatus,
        },
      });

      return {
        revision,
        batch: updatedBatch,
        evaluation,
        previousScore: batch.latestMixScore,
        nextRevisionNumber,
        status: 201 as const,
      };
    });

    if ('error' in txResult) {
      return NextResponse.json({ error: txResult.error }, { status: txResult.status });
    }

    await recordActivity({
      userId: auth.user.id,
      action: 'MIXTURE_REVISED',
      category: 'CATALOG',
      entityType: 'Batch',
      entityId: txResult.batch.id,
      summary: `Created Revision ${txResult.nextRevisionNumber} for ${txResult.batch.batchCode} (Score ${txResult.previousScore} → ${txResult.evaluation.totalScore} ${txResult.evaluation.suitability}).`,
      metadata: {
        revisionNumber: txResult.nextRevisionNumber,
        reason: parsed.data.reasonForRevision,
      },
      ipAddress: getClientIp(req),
    });

    return NextResponse.json(
      {
        revision: txResult.revision,
        batch: txResult.batch,
        evaluation: txResult.evaluation,
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof SyntaxError) {
      return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
    }
    console.error('Revise mixture error:', err);
    return NextResponse.json({ error: 'Unable to revise batch mixture.' }, { status: 500 });
  }
}
