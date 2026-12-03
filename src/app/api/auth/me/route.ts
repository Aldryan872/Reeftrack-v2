import { NextResponse } from 'next/server';
import { getServerSession, SESSION_COOKIE_NAME } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function GET() {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ user: null }, { status: 200 });
  }

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: {
      id: true,
      fullName: true,
      email: true,
      role: true,
      accountStatus: true,
      tokenVersion: true,
      organization: true,
      preferencesJson: true,
      createdAt: true,
    },
  });

  if (
    !user ||
    user.accountStatus !== 'ACTIVE' ||
    session.tokenVersion === undefined ||
    user.tokenVersion !== session.tokenVersion
  ) {
    const res = NextResponse.json({ user: null }, { status: 200 });
    res.cookies.delete(SESSION_COOKIE_NAME);
    return res;
  }

  const { tokenVersion: _tv, ...safeUser } = user;
  void _tv;
  return NextResponse.json({ user: safeUser });
}
