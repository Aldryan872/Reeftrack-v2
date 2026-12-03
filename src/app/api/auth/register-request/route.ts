import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';
import { registerRequestSchema } from '@/lib/validation/schemas';
import { getClientIp } from '@/lib/auth';
import { checkPublicActionRateLimit } from '@/lib/security';
import { recordActivity } from '@/lib/audit';

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);

  try {
    const rate = await checkPublicActionRateLimit('ACCESS_REQUEST_SUBMITTED', ip, 5);
    if (!rate.allowed) {
      return NextResponse.json(
        {
          error: `Too many access requests from this network. Please wait ${Math.ceil(rate.retryAfterSeconds / 60)} minute(s) before trying again.`,
          code: 'RATE_LIMITED',
          retryAfterSeconds: rate.retryAfterSeconds,
        },
        {
          status: 429,
          headers: { 'Retry-After': String(rate.retryAfterSeconds) },
        }
      );
    }

    const body = await req.json();
    const parsed = registerRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid registration details' },
        { status: 400 }
      );
    }

    const email = parsed.data.email.trim().toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { error: 'An account or pending request with this email already exists.' },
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
        accountStatus: 'PENDING_APPROVAL',
        organization: parsed.data.organization.trim(),
        preferencesJson: { darkMode: false },
      },
    });

    await recordActivity({
      userId: created.id,
      action: 'ACCESS_REQUEST_SUBMITTED',
      category: 'CATALOG',
      entityType: 'User',
      entityId: created.id,
      summary: `New ${created.role} access request submitted by ${created.fullName} (${created.email}) — awaiting Faculty approval.`,
      ipAddress: getClientIp(req),
    });

    return NextResponse.json(
      {
        message:
          'Access request submitted! A Faculty/Researcher administrator must approve your account before you can sign in.',
        userId: created.id,
        accountStatus: created.accountStatus,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error('Register request error:', err);
    return NextResponse.json(
      { error: 'Unable to submit access request.' },
      { status: 500 }
    );
  }
}
