import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { forgotPasswordSchema } from '@/lib/validation/schemas';
import { getClientIp } from '@/lib/auth';
import { checkPublicActionRateLimit } from '@/lib/security';
import { recordActivity } from '@/lib/audit';

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);

  try {
    const rate = await checkPublicActionRateLimit('PASSWORD_RESET_REQUESTED', ip, 5);
    if (!rate.allowed) {
      return NextResponse.json(
        {
          error: `Too many password reset requests. Please wait ${Math.ceil(rate.retryAfterSeconds / 60)} minute(s) before trying again.`,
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
    const parsed = forgotPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Enter a valid email address.' },
        { status: 400 }
      );
    }

    const email = parsed.data.email.trim().toLowerCase();
    const user = await prisma.user.findUnique({ where: { email } });

    // Always return identical non-enumerating response whether account exists or not
    if (user) {
      await recordActivity({
        userId: user.id,
        action: 'PASSWORD_RESET_REQUESTED',
        category: 'CATALOG',
        entityType: 'User',
        entityId: user.id,
        summary: `Password reset requested for ${user.fullName} (${user.email}). Faculty Admin can issue a 1-hour reset link in Research Settings.${parsed.data.note ? ` Note: ${parsed.data.note}` : ''}`,
        ipAddress: ip,
      });
    }

    return NextResponse.json({
      message:
        'If an account matches that email, a password reset request has been logged for your DOrSU Faculty/Researcher administrator to issue a one-time reset link.',
    });
  } catch {
    return NextResponse.json(
      { error: 'Unable to process password reset request.' },
      { status: 500 }
    );
  }
}
