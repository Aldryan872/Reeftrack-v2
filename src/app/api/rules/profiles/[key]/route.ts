import { NextRequest, NextResponse } from 'next/server';
import type { Prisma, RuleProfileKey } from '@prisma/client';
import { requireApiSession } from '@/lib/rbac';
import { prisma } from '@/lib/prisma';
import { ruleProfileKeySchema, updateRuleProfileSchema } from '@/lib/validation/schemas';
import { getClientIp } from '@/lib/auth';
import { recordActivity } from '@/lib/audit';

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ key: string }> }
) {
  const auth = await requireApiSession(['FACULTY_RESEARCHER']);
  if (!auth.ok) return auth.response;

  try {
    const { key } = await context.params;
    const parsedKey = ruleProfileKeySchema.safeParse(key);
    if (!parsedKey.success) {
      return NextResponse.json({ error: 'Unknown rule profile key.' }, { status: 400 });
    }

    const body = await req.json();
    const parsed = updateRuleProfileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid rule profile definition' },
        { status: 400 }
      );
    }

    const existing = await prisma.mixtureRuleProfile.findUnique({
      where: { key: parsedKey.data as RuleProfileKey },
    });
    if (!existing) {
      return NextResponse.json({ error: 'Rule profile not found.' }, { status: 404 });
    }

    const updatedRuleDef = {
      key: existing.key,
      name: parsed.data.name ?? existing.name,
      shortLabel: existing.shortLabel,
      description: parsed.data.description ?? existing.description,
      drySumLabel:
        (existing.rulesJson as Record<string, unknown>)?.drySumLabel ??
        'Ingredient Formulation Balance',
      drySumMinOptimal: parsed.data.drySumMinOptimal,
      drySumMaxOptimal: parsed.data.drySumMaxOptimal,
      drySumMinAcceptable: parsed.data.drySumMinAcceptable,
      drySumMaxAcceptable: parsed.data.drySumMaxAcceptable,
      parameters: parsed.data.parameters,
    };

    const engineerValidatedAt =
      parsed.data.engineerValidatedAt === '' || parsed.data.engineerValidatedAt === null
        ? null
        : parsed.data.engineerValidatedAt
          ? new Date(parsed.data.engineerValidatedAt)
          : existing.engineerValidatedAt;

    const updated = await prisma.mixtureRuleProfile.update({
      where: { key: existing.key },
      data: {
        name: updatedRuleDef.name,
        description: updatedRuleDef.description,
        version: { increment: 1 },
        rulesJson: updatedRuleDef as unknown as Prisma.InputJsonValue,
        validatedByEngineerName:
          parsed.data.validatedByEngineerName !== undefined
            ? parsed.data.validatedByEngineerName?.trim() || null
            : existing.validatedByEngineerName,
        engineerPrcLicenseNo:
          parsed.data.engineerPrcLicenseNo !== undefined
            ? parsed.data.engineerPrcLicenseNo?.trim() || null
            : existing.engineerPrcLicenseNo,
        engineerValidatedAt,
        engineeringBasisNotes:
          parsed.data.engineeringBasisNotes !== undefined
            ? parsed.data.engineeringBasisNotes?.trim() || null
            : existing.engineeringBasisNotes,
        updatedById: auth.user.id,
      },
    });

    await recordActivity({
      userId: auth.user.id,
      action: 'RULE_PROFILE_CALIBRATED',
      category: 'CATALOG',
      entityType: 'MixtureRuleProfile',
      entityId: updated.id,
      summary: `Calibrated ${updated.shortLabel} mixture rules to v${updated.version}${updated.validatedByEngineerName ? ` (Validated by ${updated.validatedByEngineerName}${updated.engineerPrcLicenseNo ? `, ${updated.engineerPrcLicenseNo}` : ''})` : ''}.`,
      metadata: {
        previousVersion: existing.version,
        newVersion: updated.version,
        engineerPrcLicenseNo: updated.engineerPrcLicenseNo,
      },
      ipAddress: getClientIp(req),
    });

    return NextResponse.json({ profile: updated });
  } catch (err) {
    if (err instanceof SyntaxError) {
      return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
    }
    console.error('Update rule profile error:', err);
    return NextResponse.json({ error: 'Unable to update rule profile.' }, { status: 500 });
  }
}
