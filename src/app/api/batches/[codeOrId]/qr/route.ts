import { NextRequest, NextResponse } from 'next/server';
import QRCode from 'qrcode';
import { isBatchVisibleToRole, requireApiSession } from '@/lib/rbac';
import { prisma } from '@/lib/prisma';
import { getCanonicalAppOrigin } from '@/lib/auth';
import { safeDecodeUriComponent } from '@/lib/batch-state';

export async function GET(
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

  const batch = await prisma.batch.findFirst({
    where: {
      OR: [
        { id: normalized },
        { batchCode: { equals: normalized, mode: 'insensitive' } },
      ],
    },
    include: { profile: { select: { shortLabel: true } } },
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

  const origin = getCanonicalAppOrigin(req);
  const scanUrl = `${origin}/scan/${batch.batchCode}`;

  const [dataUrl, svg] = await Promise.all([
    QRCode.toDataURL(scanUrl, {
      errorCorrectionLevel: 'H',
      margin: 2,
      width: 360,
      color: { dark: '#132B3A', light: '#FFFFFF' },
    }),
    QRCode.toString(scanUrl, {
      type: 'svg',
      errorCorrectionLevel: 'H',
      margin: 2,
      color: { dark: '#132B3A', light: '#FFFFFF' },
    }),
  ]);

  return NextResponse.json({
    batchCode: batch.batchCode,
    title: batch.title,
    profileLabel: batch.profile.shortLabel,
    mixSummaryText: batch.mixSummaryText,
    latestMixScore: batch.latestMixScore,
    latestSuitability: batch.latestSuitability,
    totalUnits: batch.totalUnits,
    status: batch.status,
    scanUrl,
    dataUrl,
    svg,
  });
}
