import crypto from 'crypto';
import { prisma } from './prisma';

const FORMULA_PREFIX = /^[=+\-@\t\r]/;

/**
 * Neutralizes CSV / Excel formula injection payloads (e.g., =CMD|..., +2+2, @SUM).
 */
export function sanitizeSpreadsheetCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (FORMULA_PREFIX.test(str)) {
    return `'${str}`;
  }
  return str;
}

/**
 * Escapes HTML special characters before interpolating user-controlled fields into HTML emails.
 */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function generateResetToken(): { rawToken: string; tokenHash: string } {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashResetToken(rawToken);
  return { rawToken, tokenHash };
}

export function hashResetToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken.trim()).digest('hex');
}

/**
 * Standard John Brooke (1996) System Usability Scale (SUS) calculation.
 */
export function computeBrookeSusScore(answers: number[]): number {
  if (!Array.isArray(answers) || answers.length !== 10) {
    throw new Error('SUS evaluation requires exactly 10 Likert answers (1–5).');
  }
  let sum = 0;
  for (let i = 0; i < 10; i++) {
    const val = answers[i];
    if (!Number.isInteger(val) || val < 1 || val > 5) {
      throw new Error(`SUS answer #${i + 1} must be an integer between 1 and 5.`);
    }
    sum += i % 2 === 0 ? val - 1 : 5 - val;
  }
  return Math.round(sum * 2.5 * 100) / 100;
}

const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const RATE_LIMIT_MAX_FAILURES = 5;

/**
 * Stateless Vercel-safe login brute-force rate limiter backed by PostgreSQL LoginHistory.
 */
export async function checkLoginRateLimit(
  emailAttempted: string,
  ipAddress: string
): Promise<{ allowed: boolean; retryAfterSeconds: number; recentFailures: number }> {
  const windowStart = new Date(Date.now() - RATE_LIMIT_WINDOW_MS);

  const [emailFailures, ipFailureRows] = await Promise.all([
    prisma.loginHistory.findMany({
      where: {
        emailAttempted: emailAttempted.toLowerCase(),
        status: 'FAILED',
        createdAt: { gte: windowStart },
      },
      orderBy: { createdAt: 'asc' },
      select: { createdAt: true },
    }),
    prisma.loginHistory.findMany({
      where: {
        ipAddress,
        status: 'FAILED',
        createdAt: { gte: windowStart },
      },
      orderBy: { createdAt: 'asc' },
      select: { createdAt: true },
      take: RATE_LIMIT_MAX_FAILURES * 3,
    }),
  ]);

  const emailLocked = emailFailures.length >= RATE_LIMIT_MAX_FAILURES;
  const ipLocked = ipFailureRows.length >= RATE_LIMIT_MAX_FAILURES * 3;
  const maxFailures = Math.max(emailFailures.length, ipFailureRows.length);

  if (emailLocked || ipLocked) {
    const oldest = emailLocked
      ? (emailFailures[0]?.createdAt ?? new Date())
      : (ipFailureRows[0]?.createdAt ?? new Date());
    const retryAfterSeconds = Math.max(
      30,
      Math.ceil((oldest.getTime() + RATE_LIMIT_WINDOW_MS - Date.now()) / 1000)
    );
    return { allowed: false, retryAfterSeconds, recentFailures: maxFailures };
  }

  return { allowed: true, retryAfterSeconds: 0, recentFailures: maxFailures };
}

// Lightweight sliding-window cache for public unauthenticated endpoints (covers non-DB requests too)
const publicActionBuckets = new Map<string, number[]>();

export async function checkPublicActionRateLimit(
  action: string,
  ipAddress: string,
  maxPerWindow = 5,
  windowMs = RATE_LIMIT_WINDOW_MS
): Promise<{ allowed: boolean; retryAfterSeconds: number }> {
  const now = Date.now();
  const windowStart = new Date(now - windowMs);
  const bucketKey = `${action}:${ipAddress}`;

  // Prune stale in-memory timestamps
  const existingMem = (publicActionBuckets.get(bucketKey) ?? []).filter((ts) => ts > now - windowMs);
  if (publicActionBuckets.size > 2000) {
    publicActionBuckets.clear();
  }

  const recentDb = await prisma.activityLog.findMany({
    where: {
      action,
      ipAddress,
      createdAt: { gte: windowStart },
    },
    orderBy: { createdAt: 'asc' },
    select: { createdAt: true },
    take: maxPerWindow,
  });

  const effectiveCount = Math.max(existingMem.length, recentDb.length);
  if (effectiveCount >= maxPerWindow) {
    const oldestMs =
      existingMem.length >= recentDb.length
        ? (existingMem[0] ?? now)
        : (recentDb[0]?.createdAt.getTime() ?? now);
    const retryAfterSeconds = Math.max(30, Math.ceil((oldestMs + windowMs - now) / 1000));
    return { allowed: false, retryAfterSeconds };
  }

  existingMem.push(now);
  publicActionBuckets.set(bucketKey, existingMem);
  return { allowed: true, retryAfterSeconds: 0 };
}

/**
 * Optional Resend email sender when RESEND_API_KEY is configured on Vercel.
 * Works zero-cost without Resend by returning emailed=false so Faculty can copy the 1-hr link.
 */
export async function sendResetEmailIfConfigured(params: {
  to: string;
  fullName: string;
  resetUrl: string;
}): Promise<{ emailed: boolean }> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return { emailed: false };

  try {
    const safeName = escapeHtml(params.fullName);
    const safeUrl = escapeHtml(params.resetUrl);
    const from = process.env.EMAIL_FROM || 'ReefTrack ACRPF <onboarding@resend.dev>';
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [params.to],
        subject: 'ReefTrack V2 (DOrSU ACRPF) — One-Time Password Reset Link',
        html: `<p>Hello ${safeName},</p><p>A Faculty Administrator issued a one-time password reset link for your ReefTrack account. This link expires in <strong>1 hour</strong>:</p><p><a href="${safeUrl}">${safeUrl}</a></p><p>If you did not request this reset, contact the DOrSU Artificial Clay Reefs Production Facility.</p>`,
      }),
    });
    return { emailed: res.ok };
  } catch {
    return { emailed: false };
  }
}
