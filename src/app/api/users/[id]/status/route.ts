import { NextRequest, NextResponse } from 'next/server';
import { requireApiSession } from '@/lib/rbac';
import { prisma } from '@/lib/prisma';
import { userStatusUpdateSchema } from '@/lib/validation/schemas';
import { getClientIp } from '@/lib/auth';
import { recordActivity } from '@/lib/audit';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiSession(['FACULTY_RESEARCHER']);
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    if (id === auth.user.id) {
      return NextResponse.json(
        { error: 'You cannot change your own account status.' },
        { status: 400 }
      );
    }

    const body = await req.json();
    const parsed = userStatusUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid account status.' }, { status: 400 });
    }

    const existing = await prisma.user.findUnique({ where: { id }, select: { id: true } });
    if (!existing) {
      return NextResponse.json({ error: 'User account not found.' }, { status: 404 });
    }

    const shouldRevokeSessions = parsed.data.accountStatus !== 'ACTIVE';
    const updated = await prisma.user.update({
      where: { id },
      data: {
        accountStatus: parsed.data.accountStatus,
        ...(shouldRevokeSessions ? { tokenVersion: { increment: 1 } } : {}),
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        role: true,
        accountStatus: true,
        organization: true,
      },
    });

    await recordActivity({
      userId: auth.user.id,
      action: 'USER_STATUS_UPDATED',
      category: 'CATALOG',
      entityType: 'User',
      entityId: updated.id,
      summary: `Updated ${updated.fullName} (${updated.email}) status to ${updated.accountStatus}.`,
      ipAddress: getClientIp(req),
    });

    return NextResponse.json({ user: updated });
  } catch (err) {
    if (err instanceof SyntaxError) {
      return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
    }
    console.error('User status update error:', err);
    return NextResponse.json({ error: 'Unable to update user status.' }, { status: 500 });
  }
}
