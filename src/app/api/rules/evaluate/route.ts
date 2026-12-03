import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireApiSession } from '@/lib/rbac';
import { evaluateMixtureRequestSchema } from '@/lib/validation/schemas';
import { evaluateMixture } from '@/lib/rule-engine/evaluateMixture';
import type { RuleProfileDefinition } from '@/lib/rule-engine/types';

export async function POST(req: NextRequest) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const parsed = evaluateMixtureRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid mixture inputs' },
        { status: 400 }
      );
    }

    const dbProfile = await prisma.mixtureRuleProfile.findUnique({
      where: { key: parsed.data.profileKey },
    });

    const result = dbProfile
      ? evaluateMixture(
          parsed.data.inputs,
          dbProfile.rulesJson as unknown as RuleProfileDefinition
        )
      : evaluateMixture(parsed.data.inputs, parsed.data.profileKey);

    return NextResponse.json({
      evaluation: result,
      ruleProfileVersion: dbProfile?.version ?? 1,
    });
  } catch (err) {
    console.error('Evaluate error:', err);
    return NextResponse.json(
      { error: 'Unable to evaluate clay mixture.' },
      { status: 500 }
    );
  }
}
