import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireApiSession } from '@/lib/rbac';

export async function GET() {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;

  const profiles = await prisma.mixtureRuleProfile.findMany({
    orderBy: [{ isDefault: 'desc' }, { key: 'asc' }],
    include: {
      updatedBy: { select: { fullName: true } },
    },
  });
  return NextResponse.json({ profiles });
}
