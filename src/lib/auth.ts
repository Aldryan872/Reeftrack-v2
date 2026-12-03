import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import type { NextRequest } from 'next/server';
import type { UserRole } from '@prisma/client';

export const SESSION_COOKIE_NAME = 'reeftrack_session';
const SESSION_REMEMBER_SECONDS = 60 * 60 * 24 * 7; // 7 days
const SESSION_SHORT_SECONDS = 60 * 60 * 12; // 12 hours

export interface SessionPayload {
  userId: string;
  email: string;
  fullName: string;
  role: UserRole;
  tokenVersion?: number;
}

function getSecretKey(): Uint8Array {
  const secret = process.env.JWT_SECRET?.trim();
  if (!secret) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error(
        'FATAL SECURITY ERROR: JWT_SECRET environment variable must be configured in production.'
      );
    }
    return new TextEncoder().encode(
      'reeftrack-v2-dev-fallback-secret-do-not-use-in-production'
    );
  }
  if (process.env.NODE_ENV === 'production' && secret.length < 24) {
    throw new Error(
      'FATAL SECURITY ERROR: JWT_SECRET must be at least 24 characters in production.'
    );
  }
  return new TextEncoder().encode(secret);
}

export async function signSessionToken(
  payload: SessionPayload,
  rememberMe = true
): Promise<string> {
  const ttl = rememberMe ? SESSION_REMEMBER_SECONDS : SESSION_SHORT_SECONDS;
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${ttl}s`)
    .sign(getSecretKey());
}

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (
      typeof payload.userId !== 'string' ||
      typeof payload.email !== 'string' ||
      typeof payload.fullName !== 'string' ||
      typeof payload.role !== 'string'
    ) {
      return null;
    }
    return {
      userId: payload.userId,
      email: payload.email,
      fullName: payload.fullName,
      role: payload.role as UserRole,
      tokenVersion:
        typeof payload.tokenVersion === 'number' ? payload.tokenVersion : undefined,
    };
  } catch {
    return null;
  }
}

export async function getServerSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

export function getSessionCookieOptions(rememberMe = true) {
  return {
    name: SESSION_COOKIE_NAME,
    httpOnly: true,
    sameSite: 'lax' as const,
    secure:
      process.env.NODE_ENV === 'production' &&
      !process.env.NEXT_PUBLIC_APP_URL?.startsWith('http://127.0.0.1') &&
      !process.env.NEXT_PUBLIC_APP_URL?.startsWith('http://localhost'),
    path: '/',
    maxAge: rememberMe ? SESSION_REMEMBER_SECONDS : SESSION_SHORT_SECONDS,
  };
}

export function getClientIp(req: NextRequest): string {
  const vercelIp = req.headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim();
  if (vercelIp) return vercelIp;
  const realIp = req.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) {
    const parts = forwarded
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length > 0) return parts[0];
  }
  return '127.0.0.1';
}

export function getCanonicalAppOrigin(req: NextRequest): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/$/, '');
  if (configured) return configured;
  return `${req.nextUrl.protocol}//${req.nextUrl.host}`;
}

export function parseDeviceLabel(userAgent: string | null): string {
  if (!userAgent) return 'Web Browser';
  const ua = userAgent.toLowerCase();
  const os = ua.includes('android')
    ? 'Android Mobile'
    : ua.includes('iphone') || ua.includes('ipad')
      ? 'iOS Mobile'
      : ua.includes('windows')
        ? 'Windows Desktop'
        : ua.includes('mac os')
          ? 'macOS Desktop'
          : 'Linux Device';
  const browser = ua.includes('edg/')
    ? 'Edge'
    : ua.includes('chrome/')
      ? 'Chrome'
      : ua.includes('firefox/')
        ? 'Firefox'
        : ua.includes('safari/')
          ? 'Safari'
          : 'Browser';
  return `${os} · ${browser}`;
}
