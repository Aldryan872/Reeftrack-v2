import { NextRequest, NextResponse } from 'next/server';
import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { requireApiSession } from '@/lib/rbac';
import { prisma } from '@/lib/prisma';

const updatePreferencesSchema = z.object({
  darkMode: z.boolean().optional(),
  qrLabelFormat: z.enum(['single', 'sheet', '6-up', '8-up', '12-up']).optional(),
  compactTables: z.boolean().optional(),
});

export async function PATCH(req: NextRequest) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const parsed = updatePreferencesSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid preferences payload.' },
        { status: 400 }
      );
    }

    const current = (auth.user.preferencesJson as Record<string, unknown>) || {};
    const updatedPrefs = {
      ...current,
      ...(parsed.data.darkMode !== undefined ? { darkMode: parsed.data.darkMode } : {}),
      ...(parsed.data.qrLabelFormat !== undefined
        ? { qrLabelFormat: parsed.data.qrLabelFormat }
        : {}),
      ...(parsed.data.compactTables !== undefined
        ? { compactTables: parsed.data.compactTables }
        : {}),
    };

    const user = await prisma.user.update({
      where: { id: auth.user.id },
      data: { preferencesJson: updatedPrefs as Prisma.InputJsonValue },
      select: { id: true, preferencesJson: true },
    });

    return NextResponse.json({ preferences: user.preferencesJson });
  } catch {
    return NextResponse.json(
      { error: 'Unable to update preferences.' },
      { status: 400 }
    );
  }
}
