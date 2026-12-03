import { NextRequest, NextResponse } from 'next/server';
import type { Prisma } from '@prisma/client';
import { requireApiSession } from '@/lib/rbac';
import { prisma } from '@/lib/prisma';
import { susEvaluationSchema } from '@/lib/validation/schemas';
import { computeBrookeSusScore, sanitizeSpreadsheetCell } from '@/lib/security';
import { getClientIp } from '@/lib/auth';
import { recordActivity } from '@/lib/audit';

export async function GET(req: NextRequest) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const format = searchParams.get('format');

  if (auth.user.role !== 'FACULTY_RESEARCHER') {
    const myResponses = await prisma.susEvaluationResponse.findMany({
      where: { userId: auth.user.id },
      orderBy: { createdAt: 'desc' },
    });
    return NextResponse.json({ myResponses });
  }

  const responses = await prisma.susEvaluationResponse.findMany({
    orderBy: { createdAt: 'desc' },
    include: {
      user: { select: { fullName: true, email: true, role: true, organization: true } },
    },
  });

  const count = responses.length;
  const meanScore =
    count > 0
      ? Math.round(
          (responses.reduce((acc, r) => acc + r.susScore, 0) / count) * 10
        ) / 10
      : 0;

  const variance =
    count > 1
      ? responses.reduce((acc, r) => acc + Math.pow(r.susScore - meanScore, 2), 0) /
        (count - 1)
      : 0;
  const stdDev = Math.round(Math.sqrt(variance) * 10) / 10;

  const roleBreakdown = (
    ['FACULTY_RESEARCHER', 'STUDENT_TECHNICIAN', 'BFAR_LGU_OFFICIAL'] as const
  ).map((role) => {
    const group = responses.filter((r) => r.roleSnapshot === role);
    const avg =
      group.length > 0
        ? Math.round(
            (group.reduce((a, b) => a + b.susScore, 0) / group.length) * 10
          ) / 10
        : 0;
    return { role, count: group.length, meanScore: avg };
  });

  if (format === 'csv') {
    const header =
      'Respondent,Email,Role,Organization,Q1,Q2,Q3,Q4,Q5,Q6,Q7,Q8,Q9,Q10,SUS_Score,Target_75_Met,Qualitative_Notes,Submitted_At\n';
    const lines = responses.map((r) => {
      const ans = Array.isArray(r.answersJson) ? (r.answersJson as number[]) : [];
      const cells = [
        sanitizeSpreadsheetCell(r.user.fullName),
        sanitizeSpreadsheetCell(r.user.email),
        sanitizeSpreadsheetCell(r.roleSnapshot),
        sanitizeSpreadsheetCell(r.user.organization),
        ...Array.from({ length: 10 }, (_, idx) => String(ans[idx] ?? '')),
        String(r.susScore),
        r.susScore >= 75 ? 'YES' : 'NO',
        sanitizeSpreadsheetCell(r.qualitativeNotes ?? ''),
        r.createdAt.toISOString(),
      ];
      return cells.map((c) => `"${c.replace(/"/g, '""')}"`).join(',');
    });
    return new NextResponse(header + lines.join('\n'), {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="ReefTrack-ChapterIV-SUS-Evaluation-${new Date().toISOString().slice(0, 10)}.csv"`,
      },
    });
  }

  return NextResponse.json({
    summary: {
      count,
      meanScore,
      stdDev,
      targetBenchmark: 75,
      meetsTarget: meanScore >= 75,
      roleBreakdown,
    },
    responses,
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const parsed = susEvaluationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid SUS submission.' },
        { status: 400 }
      );
    }

    const susScore = computeBrookeSusScore(parsed.data.answers);

    const created = await prisma.susEvaluationResponse.create({
      data: {
        userId: auth.user.id,
        roleSnapshot: auth.user.role,
        answersJson: parsed.data.answers as unknown as Prisma.InputJsonValue,
        susScore,
        qualitativeNotes: parsed.data.qualitativeNotes?.trim() || null,
      },
    });

    await recordActivity({
      userId: auth.user.id,
      action: 'SUS_EVALUATION_SUBMITTED',
      category: 'REPORTS',
      entityType: 'SusEvaluationResponse',
      entityId: created.id,
      summary: `${auth.user.fullName} (${auth.user.role}) submitted SUS Usability Evaluation (Score: ${susScore}/100).`,
      ipAddress: getClientIp(req),
    });

    return NextResponse.json({ evaluation: created, susScore }, { status: 201 });
  } catch (err) {
    console.error('SUS submit error:', err);
    return NextResponse.json(
      { error: 'Unable to save SUS evaluation.' },
      { status: 500 }
    );
  }
}
