import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';
import { loginSchema } from '@/lib/validation/schemas';
import {
  getClientIp,
  getSessionCookieOptions,
  parseDeviceLabel,
  signSessionToken,
} from '@/lib/auth';
import { checkLoginRateLimit } from '@/lib/security';
import { recordActivity, recordLoginAttempt } from '@/lib/audit';
import { getRoleHomePath } from '@/lib/utils';

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const ua = req.headers.get('user-agent');
  const deviceLabel = parseDeviceLabel(ua);

  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid login payload' },
        { status: 400 }
      );
    }

    const email = parsed.data.email.trim().toLowerCase();

    // Stateless PostgreSQL-backed brute-force lockout (5 failures / 15 min)
    const rateCheck = await checkLoginRateLimit(email, ip);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        {
          error: `Too many failed sign-in attempts. Please wait ${Math.ceil(rateCheck.retryAfterSeconds / 60)} minute(s) before trying again.`,
          code: 'RATE_LIMITED',
          retryAfterSeconds: rateCheck.retryAfterSeconds,
        },
        {
          status: 429,
          headers: { 'Retry-After': String(rateCheck.retryAfterSeconds) },
        }
      );
    }

    const user = await prisma.user.findUnique({ where: { email } });

    if (!user) {
      await recordLoginAttempt({
        emailAttempted: email,
        status: 'FAILED',
        ipAddress: ip,
        userAgent: ua,
        deviceLabel,
      });
      return NextResponse.json(
        { error: 'Invalid email or password.' },
        { status: 401 }
      );
    }

    const passwordValid = await bcrypt.compare(parsed.data.password, user.passwordHash);
    if (!passwordValid) {
      await recordLoginAttempt({
        userId: user.id,
        emailAttempted: email,
        roleSnapshot: user.role,
        status: 'FAILED',
        ipAddress: ip,
        userAgent: ua,
        deviceLabel,
      });
      return NextResponse.json(
        { error: 'Invalid email or password.' },
        { status: 401 }
      );
    }

    if (parsed.data.selectedRole && parsed.data.selectedRole !== user.role) {
      await recordLoginAttempt({
        userId: user.id,
        emailAttempted: email,
        roleSnapshot: user.role,
        status: 'FAILED',
        ipAddress: ip,
        userAgent: ua,
        deviceLabel,
      });
      return NextResponse.json(
        {
          error:
            'This account is registered under a different workspace role. Please select the matching access type.',
        },
        { status: 403 }
      );
    }

    if (user.accountStatus === 'PENDING_APPROVAL') {
      await recordLoginAttempt({
        userId: user.id,
        emailAttempted: email,
        roleSnapshot: user.role,
        status: 'PENDING_BLOCKED',
        ipAddress: ip,
        userAgent: ua,
        deviceLabel,
      });
      return NextResponse.json(
        {
          error:
            'Your access request is still pending Faculty/Researcher approval. Please wait for activation.',
          code: 'PENDING_APPROVAL',
        },
        { status: 403 }
      );
    }

    if (user.accountStatus === 'SUSPENDED') {
      await recordLoginAttempt({
        userId: user.id,
        emailAttempted: email,
        roleSnapshot: user.role,
        status: 'FAILED',
        ipAddress: ip,
        userAgent: ua,
        deviceLabel,
      });
      return NextResponse.json(
        { error: 'This account has been suspended by an administrator.' },
        { status: 403 }
      );
    }

    const rememberMe = parsed.data.rememberMe ?? true;
    const token = await signSessionToken(
      {
        userId: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        tokenVersion: user.tokenVersion,
      },
      rememberMe
    );

    await recordLoginAttempt({
      userId: user.id,
      emailAttempted: email,
      roleSnapshot: user.role,
      status: 'SUCCESS',
      ipAddress: ip,
      userAgent: ua,
      deviceLabel,
    });

    await recordActivity({
      userId: user.id,
      action: 'USER_LOGIN',
      category: 'CATALOG',
      entityType: 'User',
      entityId: user.id,
      summary: `${user.fullName} signed in (${deviceLabel}).`,
      ipAddress: ip,
    });

    const res = NextResponse.json({
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        organization: user.organization,
        preferencesJson: user.preferencesJson,
      },
      redirectTo: getRoleHomePath(user.role),
    });

    res.cookies.set({ ...getSessionCookieOptions(rememberMe), value: token });
    return res;
  } catch (err) {
    console.error('Login error:', err);
    return NextResponse.json({ error: 'Authentication failed.' }, { status: 500 });
  }
}
