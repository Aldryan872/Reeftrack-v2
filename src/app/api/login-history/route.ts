import { NextRequest, NextResponse } from 'next/server';
import { requireApiSession } from '@/lib/rbac';
import { prisma } from '@/lib/prisma';
import { parseSafePagination } from '@/lib/batch-state';

export async function GET(req: NextRequest) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const paging = parseSafePagination(searchParams, { defaultPageSize: 50, maxPageSize: 100 });
  if (!paging.ok) {
    return NextResponse.json({ error: paging.error }, { status: 400 });
  }
  const { page, pageSize } = paging;

  const where =
    auth.user.role === 'FACULTY_RESEARCHER' ? {} : { userId: auth.user.id };

  const [total, totalLogins, failedAttempts, records] = await Promise.all([
    prisma.loginHistory.count({ where }),
    prisma.loginHistory.count({ where: { ...where, status: 'SUCCESS' } }),
    prisma.loginHistory.count({ where: { ...where, status: { not: 'SUCCESS' } } }),
    prisma.loginHistory.findMany({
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
    records,
    summary: {
      totalLogins,
      failedAttempts,
      activeRole: auth.user.role,
    },
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    },
  });
}
