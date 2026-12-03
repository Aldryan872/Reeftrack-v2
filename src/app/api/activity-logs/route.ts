import { NextRequest, NextResponse } from 'next/server';
import type { Prisma } from '@prisma/client';
import { requireApiSession } from '@/lib/rbac';
import { prisma } from '@/lib/prisma';
import { parseSafePagination } from '@/lib/batch-state';

const ALLOWED_CATEGORIES = new Set(['CATALOG', 'REPORTS', 'ARCHIVE', 'OPERATIONS']);

export async function GET(req: NextRequest) {
  const auth = await requireApiSession(['FACULTY_RESEARCHER', 'STUDENT_TECHNICIAN', 'BFAR_LGU_OFFICIAL']);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const category = searchParams.get('category')?.toUpperCase();
  const paging = parseSafePagination(searchParams, { defaultPageSize: 50, maxPageSize: 100 });
  if (!paging.ok) {
    return NextResponse.json({ error: paging.error }, { status: 400 });
  }
  const { page, pageSize } = paging;

  const roleScope: Prisma.ActivityLogWhereInput =
    auth.user.role === 'STUDENT_TECHNICIAN'
      ? { userId: auth.user.id }
      : auth.user.role === 'BFAR_LGU_OFFICIAL'
        ? {
            OR: [
              { userId: auth.user.id },
              { category: 'ARCHIVE', entityType: 'RegulatoryAudit' },
            ],
          }
        : {};

  const where: Prisma.ActivityLogWhereInput = {
    ...roleScope,
    ...(category && ALLOWED_CATEGORIES.has(category) ? { category } : {}),
  };

  const [total, logs] = await Promise.all([
    prisma.activityLog.count({ where }),
    prisma.activityLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        user: { select: { fullName: true, email: true, role: true } },
      },
    }),
  ]);

  return NextResponse.json({
    logs,
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    },
  });
}
