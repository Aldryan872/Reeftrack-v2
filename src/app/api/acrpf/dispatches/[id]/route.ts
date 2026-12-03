import { NextRequest, NextResponse } from 'next/server';
import { requireApiSession } from '@/lib/rbac';
import { prisma } from '@/lib/prisma';
import { updateDispatchSchema } from '@/lib/validation/schemas';
import { normalizeUtcDate } from '@/lib/acrpf/ledgerMath';
import { recordActivity } from '@/lib/audit';
import { getClientIp } from '@/lib/auth';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiSession(['FACULTY_RESEARCHER', 'STUDENT_TECHNICIAN']);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const existing = await prisma.brickDispatch.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: 'Dispatch record not found.' }, { status: 404 });
  }

  try {
    const body = await req.json();
    const parsed = updateDispatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid dispatch update' },
        { status: 400 }
      );
    }

    const nextReturned = parsed.data.quantityReturned ?? existing.quantityReturned;
    const nextDamaged = parsed.data.damagedOnReturn ?? existing.damagedOnReturn;
    const nextRetained = parsed.data.retainedByRecipient ?? existing.retainedByRecipient;

    if (nextReturned + nextRetained > existing.quantityOut) {
      return NextResponse.json(
        {
          error: `Returned (${nextReturned}) + retained (${nextRetained}) units cannot exceed quantity dispatched (${existing.quantityOut}).`,
        },
        { status: 400 }
      );
    }
    if (nextDamaged > nextReturned) {
      return NextResponse.json(
        {
          error: `Damaged-on-return count (${nextDamaged}) cannot exceed total returned units (${nextReturned}).`,
        },
        { status: 400 }
      );
    }

    const updated = await prisma.brickDispatch.update({
      where: { id },
      data: {
        quantityReturned: nextReturned,
        damagedOnReturn: nextDamaged,
        retainedByRecipient: nextRetained,
        returnDate:
          parsed.data.returnDate !== undefined
            ? parsed.data.returnDate
              ? normalizeUtcDate(parsed.data.returnDate)
              : null
            : existing.returnDate,
        remarks:
          parsed.data.remarks !== undefined
            ? parsed.data.remarks?.trim() || null
            : existing.remarks,
      },
    });

    await recordActivity({
      userId: auth.user.id,
      action: 'BRICK_DISPATCH_RECONCILED',
      category: 'OPERATIONS',
      entityType: 'BrickDispatch',
      entityId: id,
      summary: `Reconciled return for ${existing.destinationName}: ${updated.quantityReturned} returned (${updated.damagedOnReturn} damaged), ${updated.retainedByRecipient} retained.`,
      ipAddress: getClientIp(req),
    });

    return NextResponse.json({ dispatch: updated });
  } catch (err) {
    if (err instanceof SyntaxError) {
      return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
    }
    console.error('Update brick dispatch error:', err);
    return NextResponse.json({ error: 'Unable to update dispatch record.' }, { status: 500 });
  }
}
