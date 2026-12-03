import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { requireApiSession } from '@/lib/rbac';
import { prisma } from '@/lib/prisma';
import { provisionUserSchema } from '@/lib/validation/schemas';
import { getClientIp } from '@/lib/auth';
import { recordActivity } from '@/lib/audit';

export async function GET() {
  const auth = await requireApiSession(['FACULTY_RESEARCHER']);
  if (!auth.ok) return auth.response;

  const users = await prisma.user.findMany({
    orderBy: [{ accountStatus: 'asc' }, { createdAt: 'desc' }],
    select: {
      id: true,
      fullName: true,
      email: true,
      role: true,
      accountStatus: true,
      organization: true,
      createdAt: true,
    },
  });

  return NextResponse.json({ users });
}

export async function POST(req: NextRequest) {
  const auth = await requireApiSession(['FACULTY_RESEARCHER']);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const parsed = provisionUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid user payload' },
        { status: 400 }
      );
    }

    const email = parsed.data.email.trim().toLowerCase();
    const exists = await prisma.user.findUnique({ where: { email } });
    if (exists) {
      return NextResponse.json(
        { error: 'Email is already registered.' },
        { status: 409 }
      );
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, 12);
    const created = await prisma.user.create({
      data: {
        fullName: parsed.data.fullName.trim(),
        email,
        passwordHash,
        role: parsed.data.role,
        accountStatus: 'ACTIVE',
        organization: parsed.data.organization.trim(),
        createdById: auth.user.id,
        preferencesJson: { darkMode: false },
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        role: true,
        accountStatus: true,
        organization: true,
        createdAt: true,
      },
    });

    await recordActivity({
      userId: auth.user.id,
      action: 'USER_PROVISIONED',
      category: 'CATALOG',
      entityType: 'User',
      entityId: created.id,
      summary: `Provisioned active ${created.role} account for ${created.fullName} (${created.email}).`,
      ipAddress: getClientIp(req),
    });

    return NextResponse.json({ user: created }, { status: 201 });
  } catch (err) {
    console.error('User provision error:', err);
    return NextResponse.json({ error: 'Unable to create account.' }, { status: 500 });
  }
}
