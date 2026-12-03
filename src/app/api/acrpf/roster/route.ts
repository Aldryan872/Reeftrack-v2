import { NextRequest, NextResponse } from 'next/server';
import { requireApiSession } from '@/lib/rbac';
import { prisma } from '@/lib/prisma';
import {
  activateRosterTemplateSchema,
  updateRosterSlotSchema,
} from '@/lib/validation/schemas';
import { getDefaultAcrpfSchedules } from '@/lib/acrpf/parseWorkbook';
import { recordActivity } from '@/lib/audit';
import { getClientIp } from '@/lib/auth';

let seedInitPromise: Promise<void> | null = null;

async function ensureSchedulesExist() {
  if (!seedInitPromise) {
    seedInitPromise = (async () => {
      await prisma.$transaction(async (tx) => {
        const count = await tx.staffRotationSchedule.count();
        if (count === 0) {
          for (const sched of getDefaultAcrpfSchedules()) {
            await tx.staffRotationSchedule.create({
              data: {
                name: sched.name,
                templateType: sched.templateType,
                isActive: sched.isActive,
                dailyBrickTarget: sched.dailyBrickTarget,
                dailyClayTargetKg: sched.dailyClayTargetKg,
                dryMixFormulaNote: sched.dryMixFormulaNote,
                slots: { create: sched.slots },
              },
            });
          }
        }
      });
    })().finally(() => {
      seedInitPromise = null;
    });
  }
  await seedInitPromise;
}

export async function GET() {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;

  await ensureSchedulesExist();

  const schedules = await prisma.staffRotationSchedule.findMany({
    orderBy: [{ isActive: 'desc' }, { templateType: 'asc' }],
    include: {
      updatedBy: { select: { fullName: true } },
      slots: {
        orderBy: [{ taskCategory: 'asc' }, { dayOfWeek: 'asc' }],
      },
    },
  });

  const activeSchedule = schedules.find((s) => s.isActive) || schedules[0] || null;
  const phtNow = new Date(Date.now() + 8 * 3600_000);
  const rawDow = phtNow.getUTCDay();
  const isWeekend = rawDow === 0 || rawDow === 6;
  const effectiveDow = isWeekend ? 1 : rawDow;
  const todaySlots = activeSchedule
    ? activeSchedule.slots.filter((s) => s.dayOfWeek === effectiveDow)
    : [];

  return NextResponse.json({
    schedules,
    activeSchedule,
    today: {
      dayOfWeek: effectiveDow,
      isWeekend,
      dayName: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][
        rawDow
      ],
      effectiveDayName: ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'][
        effectiveDow
      ],
      slots: todaySlots,
    },
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireApiSession(['FACULTY_RESEARCHER']);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const parsed = activateRosterTemplateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid template selection' },
        { status: 400 }
      );
    }

    await ensureSchedulesExist();

    const activated = await prisma.$transaction(async (tx) => {
      const target = await tx.staffRotationSchedule.findFirst({
        where: { templateType: parsed.data.templateType },
      });
      if (!target) return null;

      await tx.staffRotationSchedule.updateMany({
        data: { isActive: false },
      });
      return tx.staffRotationSchedule.update({
        where: { id: target.id },
        data: { isActive: true, updatedById: auth.user.id },
        include: {
          slots: { orderBy: [{ taskCategory: 'asc' }, { dayOfWeek: 'asc' }] },
        },
      });
    });

    if (!activated) {
      return NextResponse.json({ error: 'Requested schedule template not found.' }, { status: 404 });
    }

    await recordActivity({
      userId: auth.user.id,
      action: 'STAFF_ROSTER_SWITCHED',
      category: 'OPERATIONS',
      entityType: 'StaffRotationSchedule',
      entityId: activated.id,
      summary: `Activated ACRPF Staff Rotation template: ${activated.name} (Target: ${activated.dailyBrickTarget} bricks / ${activated.dailyClayTargetKg} kg/day).`,
      ipAddress: getClientIp(req),
    });

    return NextResponse.json({ activeSchedule: activated });
  } catch (err) {
    if (err instanceof SyntaxError) {
      return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
    }
    console.error('Switch roster template error:', err);
    return NextResponse.json({ error: 'Unable to activate schedule template.' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requireApiSession(['FACULTY_RESEARCHER']);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const parsed = updateRosterSlotSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid roster slot update' },
        { status: 400 }
      );
    }

    const txResult = await prisma.$transaction(async (tx) => {
      const existing = await tx.staffRotationSlot.findUnique({
        where: { id: parsed.data.slotId },
      });
      if (!existing) return null;

      const updated = await tx.staffRotationSlot.update({
        where: { id: existing.id },
        data: {
          assignedNames: parsed.data.assignedNames.trim(),
          backupNames:
            parsed.data.backupNames !== undefined
              ? parsed.data.backupNames?.trim() || null
              : existing.backupNames,
          isWfh: parsed.data.isWfh !== undefined ? parsed.data.isWfh : existing.isWfh,
          targetText: parsed.data.targetText?.trim() || existing.targetText,
          remarks:
            parsed.data.remarks !== undefined
              ? parsed.data.remarks?.trim() || null
              : existing.remarks,
        },
      });

      await tx.staffRotationSchedule.update({
        where: { id: existing.scheduleId },
        data: { updatedById: auth.user.id },
      });

      return { existing, updated };
    });

    if (!txResult) {
      return NextResponse.json({ error: 'Roster slot not found.' }, { status: 404 });
    }

    await recordActivity({
      userId: auth.user.id,
      action: 'STAFF_ROSTER_UPDATED',
      category: 'OPERATIONS',
      entityType: 'StaffRotationSlot',
      entityId: txResult.updated.id,
      summary: `Updated ${txResult.existing.taskCategory} assignment (Day ${txResult.existing.dayOfWeek}) to ${txResult.updated.assignedNames}.`,
      ipAddress: getClientIp(req),
    });

    return NextResponse.json({ slot: txResult.updated });
  } catch (err) {
    if (err instanceof SyntaxError) {
      return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
    }
    console.error('Update roster slot error:', err);
    return NextResponse.json({ error: 'Unable to update staff rotation slot.' }, { status: 500 });
  }
}
