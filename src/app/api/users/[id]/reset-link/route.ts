import { NextRequest, NextResponse } from 'next/server';
import { requireApiSession } from '@/lib/rbac';
import { prisma } from '@/lib/prisma';
import { generateResetToken, sendResetEmailIfConfigured } from '@/lib/security';
import { getCanonicalAppOrigin, getClientIp } from '@/lib/auth';
import { recordActivity } from '@/lib/audit';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiSession(['FACULTY_RESEARCHER']);
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const targetUser = await prisma.user.findUnique({ where: { id } });
    if (!targetUser) {
      return NextResponse.json({ error: 'User account not found.' }, { status: 404 });
    }

    const { rawToken, tokenHash } = generateResetToken();
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    await prisma.$transaction([
      prisma.passwordResetToken.updateMany({
        where: { userId: targetUser.id, usedAt: null },
        data: { usedAt: new Date() },
      }),
      prisma.passwordResetToken.create({
        data: {
          userId: targetUser.id,
          tokenHash,
          createdByAdminId: auth.user.id,
          expiresAt,
        },
      }),
    ]);

    const origin = getCanonicalAppOrigin(req);
    const resetUrl = `${origin}/reset-password?token=${rawToken}`;

    const emailResult = await sendResetEmailIfConfigured({
      to: targetUser.email,
      fullName: targetUser.fullName,
      resetUrl,
    });

    await recordActivity({
      userId: auth.user.id,
      action: 'PASSWORD_RESET_LINK_ISSUED',
      category: 'CATALOG',
      entityType: 'User',
      entityId: targetUser.id,
      summary: `Issued 1-hour password reset link for ${targetUser.fullName} (${targetUser.email})${emailResult.emailed ? ' and dispatched via email' : ''}.`,
      ipAddress: getClientIp(req),
    });

    return NextResponse.json(
      {
        resetUrl,
        token: rawToken,
        expiresAt: expiresAt.toISOString(),
        emailed: emailResult.emailed,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error('Reset link issue error:', err);
    return NextResponse.json(
      { error: 'Unable to issue password reset link.' },
      { status: 500 }
    );
  }
}
