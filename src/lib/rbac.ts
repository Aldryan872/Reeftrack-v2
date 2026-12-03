import { NextResponse } from 'next/server';
import type { BatchStatus, User, UserRole } from '@prisma/client';
import { getServerSession, SESSION_COOKIE_NAME } from './auth';
import { prisma } from './prisma';

export const BFAR_VISIBLE_STATUSES: BatchStatus[] = [
  'VALIDATED_READY',
  'PARTIALLY_DEPLOYED',
  'FULLY_DEPLOYED',
  'ARCHIVED',
];

const BFAR_VISIBLE_SET = new Set<BatchStatus>(BFAR_VISIBLE_STATUSES);

export function isBatchVisibleToRole(status: BatchStatus, role: UserRole): boolean {
  if (role === 'BFAR_LGU_OFFICIAL') {
    return BFAR_VISIBLE_SET.has(status);
  }
  return true;
}

export type AuthGuardResult =
  | { ok: true; user: User }
  | { ok: false; response: NextResponse };

export async function requireApiSession(allowedRoles?: UserRole[]): Promise<AuthGuardResult> {
  const session = await getServerSession();
  if (!session) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Authentication required. Please log in to ReefTrack.' },
        { status: 401 }
      ),
    };
  }

  const user = await prisma.user.findUnique({ where: { id: session.userId } });
  if (!user || user.accountStatus !== 'ACTIVE') {
    const res = NextResponse.json(
      { error: 'Your account is not active. Contact a Faculty Researcher.' },
      { status: user ? 403 : 401 }
    );
    res.cookies.delete(SESSION_COOKIE_NAME);
    return { ok: false, response: res };
  }

  if (session.tokenVersion === undefined || user.tokenVersion !== session.tokenVersion) {
    const res = NextResponse.json(
      { error: 'Your session has expired or been revoked. Please sign in again.' },
      { status: 401 }
    );
    res.cookies.delete(SESSION_COOKIE_NAME);
    return { ok: false, response: res };
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error:
            user.role === 'BFAR_LGU_OFFICIAL'
              ? 'BFAR/LGU Official accounts have strict read-only access to production records and may only submit regulatory compliance audits.'
              : 'You do not have permission to perform this action.',
        },
        { status: 403 }
      ),
    };
  }

  return { ok: true, user };
}
