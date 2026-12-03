import type { LoginOutcome, Prisma, UserRole } from '@prisma/client';
import { prisma } from './prisma';

export async function recordActivity(params: {
  userId?: string | null;
  action: string;
  category?: 'CATALOG' | 'REPORTS' | 'ARCHIVE' | 'OPERATIONS';
  entityType: string;
  entityId?: string | null;
  summary: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
}) {
  try {
    await prisma.activityLog.create({
      data: {
        userId: params.userId ?? null,
        action: params.action,
        category: params.category ?? 'CATALOG',
        entityType: params.entityType,
        entityId: params.entityId ?? null,
        summary: params.summary,
        metadataJson: (params.metadata ?? {}) as Prisma.InputJsonValue,
        ipAddress: params.ipAddress ?? null,
      },
    });
  } catch (err) {
    console.error('Failed to write ActivityLog:', err);
  }
}

export async function recordLoginAttempt(params: {
  userId?: string | null;
  emailAttempted: string;
  roleSnapshot?: UserRole | null;
  status: LoginOutcome;
  ipAddress?: string;
  userAgent?: string | null;
  deviceLabel?: string;
}) {
  try {
    await prisma.loginHistory.create({
      data: {
        userId: params.userId ?? null,
        emailAttempted: params.emailAttempted,
        roleSnapshot: params.roleSnapshot ?? null,
        status: params.status,
        ipAddress: params.ipAddress ?? null,
        userAgent: params.userAgent ?? null,
        deviceLabel: params.deviceLabel ?? 'Web Browser',
      },
    });
  } catch (err) {
    console.error('Failed to write LoginHistory:', err);
  }
}
