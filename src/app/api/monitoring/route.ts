import { NextRequest, NextResponse } from 'next/server';
import { BFAR_VISIBLE_STATUSES, requireApiSession } from '@/lib/rbac';
import { prisma } from '@/lib/prisma';
import { createMonitoringSchema } from '@/lib/validation/schemas';
import {
  deleteUploadedFile,
  type UploadedMediaResult,
  uploadMonitoringFile,
  UploadValidationError,
} from '@/lib/storage';
import { getClientIp } from '@/lib/auth';
import { recordActivity } from '@/lib/audit';

export async function GET() {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;

  const isBfar = auth.user.role === 'BFAR_LGU_OFFICIAL';
  const logs = await prisma.monitoringLog.findMany({
    where: isBfar
      ? {
          validationStatus: 'VALIDATED',
          deployment: { batch: { status: { in: BFAR_VISIBLE_STATUSES } } },
        }
      : undefined,
    orderBy: { monitoringDate: 'desc' },
    include: {
      deployment: {
        include: {
          batch: {
            select: {
              id: true,
              batchCode: true,
              title: true,
              profileKey: true,
              latestMixScore: true,
            },
          },
        },
      },
      recordedBy: { select: { fullName: true, role: true } },
      validatedBy: { select: { fullName: true } },
      attachments: true,
    },
  });

  return NextResponse.json({ monitoringLogs: logs });
}

export async function POST(req: NextRequest) {
  const auth = await requireApiSession(['FACULTY_RESEARCHER', 'STUDENT_TECHNICIAN']);
  if (!auth.ok) return auth.response;

  const uploadedFiles: UploadedMediaResult[] = [];

  try {
    const contentType = req.headers.get('content-type') || '';
    let rawFields: Record<string, unknown> = {};
    const files: File[] = [];

    if (contentType.includes('multipart/form-data')) {
      const formData = await req.formData();
      for (const [, value] of formData.entries()) {
        if (value instanceof File && value.size > 0) {
          files.push(value);
        }
      }
      for (const [key, value] of formData.entries()) {
        if (typeof value === 'string') {
          rawFields[key] = value === '' ? undefined : value;
        }
      }
    } else {
      rawFields = await req.json();
    }

    const parsed = createMonitoringSchema.safeParse(rawFields);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid monitoring data' },
        { status: 400 }
      );
    }

    if (files.length > 5) {
      return NextResponse.json(
        { error: 'Maximum of 5 photo/document attachments per monitoring entry.' },
        { status: 400 }
      );
    }

    const deployment = await prisma.deployment.findUnique({
      where: { id: parsed.data.deploymentId },
      include: { batch: true },
    });
    if (!deployment) {
      return NextResponse.json(
        { error: 'Deployment site record not found.' },
        { status: 404 }
      );
    }

    for (const f of files) {
      uploadedFiles.push(await uploadMonitoringFile(f));
    }

    const isFaculty = auth.user.role === 'FACULTY_RESEARCHER';

    const created = await prisma.monitoringLog.create({
      data: {
        deploymentId: deployment.id,
        monitoringDate: new Date(parsed.data.monitoringDate),
        structuralCondition: parsed.data.structuralCondition,
        reefHealthStatus: parsed.data.reefHealthStatus,
        coralRecruitCount: parsed.data.coralRecruitCount,
        avgCoralGrowthCm: parsed.data.avgCoralGrowthCm,
        biocolonizationPercent: parsed.data.biocolonizationPercent,
        fishAbundanceNotes: parsed.data.fishAbundanceNotes?.trim() || null,
        waterTempC: parsed.data.waterTempC ?? null,
        visibilityMeters: parsed.data.visibilityMeters ?? null,
        fieldNotes: parsed.data.fieldNotes.trim(),
        validationStatus: isFaculty ? 'VALIDATED' : 'PENDING_REVIEW',
        recordedById: auth.user.id,
        validatedById: isFaculty ? auth.user.id : null,
        validatedAt: isFaculty ? new Date() : null,
        attachments:
          uploadedFiles.length > 0
            ? {
                create: uploadedFiles.map((u) => ({
                  fileName: u.fileName,
                  mimeType: u.mimeType,
                  sizeBytes: u.sizeBytes,
                  storageUrl: u.storageUrl,
                })),
              }
            : undefined,
      },
      include: {
        attachments: true,
        deployment: { include: { batch: true } },
        recordedBy: { select: { fullName: true, role: true } },
      },
    });

    await recordActivity({
      userId: auth.user.id,
      action: 'MONITORING_LOG_RECORDED',
      category: 'CATALOG',
      entityType: 'MonitoringLog',
      entityId: created.id,
      summary: `Logged post-deployment monitoring for ${deployment.batch.batchCode} at ${deployment.siteName} (${created.coralRecruitCount} coral recruits, ${created.avgCoralGrowthCm} cm avg growth, ${created.reefHealthStatus}).`,
      ipAddress: getClientIp(req),
    });

    return NextResponse.json({ monitoringLog: created }, { status: 201 });
  } catch (err) {
    if (uploadedFiles.length > 0) {
      await Promise.allSettled(uploadedFiles.map((u) => deleteUploadedFile(u.storageUrl)));
    }
    if (err instanceof UploadValidationError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    if (err instanceof SyntaxError) {
      return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
    }
    console.error('Monitoring upload error:', err);
    return NextResponse.json(
      { error: 'Unable to save monitoring record.' },
      { status: 500 }
    );
  }
}
