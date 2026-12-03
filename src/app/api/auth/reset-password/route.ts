import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';
import { resetPasswordSchema } from '@/lib/validation/schemas';
import { hashResetToken } from '@/lib/security';
import { getClientIp } from '@/lib/auth';
import { recordActivity } from '@/lib/audit';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = resetPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid reset request.' },
        { status: 400 }
      );
    }

    const tokenHash = hashResetToken(parsed.data.token);
    const tokenRecord = await prisma.passwordResetToken.findUnique({
      where: { tokenHash },
      include: { user: { select: { id: true, fullName: true } } },
    });

    const now = new Date();
    if (!tokenRecord || tokenRecord.usedAt || tokenRecord.expiresAt < now) {
      return NextResponse.json(
        {
          error:
            'This password reset link is invalid, already used, or expired. Ask a Faculty Administrator for a fresh link.',
        },
        { status: 400 }
      );
    }

    const newHash = await bcrypt.hash(parsed.data.newPassword, 12);

    const outcome = await prisma.$transaction(async (tx) => {
      const consumed = await tx.passwordResetToken.updateMany({
        where: {
          id: tokenRecord.id,
          usedAt: null,
          expiresAt: { gt: new Date() },
        },
        data: { usedAt: new Date() },
      });

      if (consumed.count !== 1) {
        return { conflict: true as const };
      }

      // Invalidate any other outstanding reset tokens for this user and revoke active JWT sessions
      await tx.passwordResetToken.updateMany({
        where: { userId: tokenRecord.userId, usedAt: null },
        data: { usedAt: new Date() },
      });

      await tx.user.update({
        where: { id: tokenRecord.userId },
        data: {
          passwordHash: newHash,
          tokenVersion: { increment: 1 },
        },
      });

      return { conflict: false as const };
    });

    if (outcome.conflict) {
      return NextResponse.json(
        {
          error:
            'This password reset link has already been used or expired. Ask a Faculty Administrator for a fresh link.',
        },
        { status: 400 }
      );
    }

    await recordActivity({
      userId: tokenRecord.userId,
      action: 'PASSWORD_RESET_COMPLETED',
      category: 'CATALOG',
      entityType: 'User',
      entityId: tokenRecord.userId,
      summary: `${tokenRecord.user.fullName} completed a one-time password reset.`,
      ipAddress: getClientIp(req),
    });

    return NextResponse.json({
      message: 'Your password has been reset. You may now log in with your new credentials.',
    });
  } catch (err) {
    console.error('Reset password error:', err);
    return NextResponse.json({ error: 'Unable to reset password.' }, { status: 500 });
  }
}
