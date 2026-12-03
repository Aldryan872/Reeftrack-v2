import { NextRequest, NextResponse } from 'next/server';
import { isBatchVisibleToRole, requireApiSession } from '@/lib/rbac';
import { prisma } from '@/lib/prisma';
import { qrScanEventSchema } from '@/lib/validation/schemas';
import { getClientIp, parseDeviceLabel } from '@/lib/auth';
import { safeDecodeUriComponent } from '@/lib/batch-state';
import { recordActivity } from '@/lib/audit';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ codeOrId: string }> }
) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;

  const { codeOrId } = await context.params;
  const normalized = safeDecodeUriComponent(codeOrId);
  if (!normalized) {
    return NextResponse.json({ error: 'Invalid batch code parameter.' }, { status: 400 });
  }

  const body = await req.json().catch(() => ({}));
  const parsed = qrScanEventSchema.safeParse(body);
  const source = parsed.success ? parsed.data.source : 'DIRECT_URL';

  const batch = await prisma.batch.findFirst({
    where: {
      OR: [
        { id: normalized },
        { batchCode: { equals: normalized, mode: 'insensitive' } },
      ],
    },
    select: { id: true, batchCode: true, status: true },
  });

  if (!batch) {
    return NextResponse.json({ error: 'Batch not found.' }, { status: 404 });
  }

  if (!isBatchVisibleToRole(batch.status, auth.user.role)) {
    return NextResponse.json(
      { error: 'This batch has not yet been validated for regulatory review.' },
      { status: 403 }
    );
  }

  const ip = getClientIp(req);
  const deviceLabel = parseDeviceLabel(req.headers.get('user-agent'));

  const scan = await prisma.qrScanEvent.create({
    data: {
      batchId: batch.id,
      scannedById: auth.user.id,
      source,
      deviceLabel,
      ipAddress: ip,
    },
  });

  await recordActivity({
    userId: auth.user.id,
    action: 'QR_SCANNED',
    category: 'CATALOG',
    entityType: 'Batch',
    entityId: batch.id,
    summary: `Scanned QR code for ${batch.batchCode} via ${source} (${deviceLabel}).`,
    ipAddress: ip,
  });

  return NextResponse.json({ scan }, { status: 201 });
}
