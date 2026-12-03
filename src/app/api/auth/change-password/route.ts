import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { requireApiSession } from '@/lib/rbac';
import { prisma } from '@/lib/prisma';
import { changePasswordSchema } from '@/lib/validation/schemas';
import {
  getClientIp,
  getSessionCookieOptions,
  signSessionToken,
} from '@/lib/auth';
import { recordActivity } from '@/lib/audit';

export async function POST(req: NextRequest) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const parsed = changePasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid password payload' },
        { status: 400 }
      );
    }

    const valid = await bcrypt.compare(
      parsed.data.currentPassword,
      auth.user.passwordHash
    );
    if (!valid) {
      return NextResponse.json(
        { error: 'Current password is incorrect.' },
        { status: 401 }
      );
    }

    const newHash = await bcrypt.hash(parsed.data.newPassword, 12);
    const updatedUser = await prisma.user.update({
      where: { id: auth.user.id },
      data: {
        passwordHash: newHash,
        tokenVersion: { increment: 1 },
      },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        tokenVersion: true,
      },
    });

    const freshToken = await signSessionToken(
      {
        userId: updatedUser.id,
        email: updatedUser.email,
        fullName: updatedUser.fullName,
        role: updatedUser.role,
        tokenVersion: updatedUser.tokenVersion,
      },
      true
    );

    await recordActivity({
      userId: auth.user.id,
      action: 'PASSWORD_CHANGED',
      category: 'CATALOG',
      entityType: 'User',
      entityId: auth.user.id,
      summary: `${auth.user.fullName} changed their account password.`,
      ipAddress: getClientIp(req),
    });

    const res = NextResponse.json({ message: 'Password updated successfully.' });
    res.cookies.set({ ...getSessionCookieOptions(true), value: freshToken });
    return res;
  } catch (err) {
    if (err instanceof SyntaxError) {
      return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
    }
    console.error('Change password error:', err);
    return NextResponse.json(
      { error: 'Unable to update password.' },
      { status: 500 }
    );
  }
}
