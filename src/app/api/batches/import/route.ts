import { NextRequest, NextResponse } from 'next/server';
import ExcelJS from 'exceljs';
import type { BatchStatus, Prisma, RuleProfileKey } from '@prisma/client';
import { requireApiSession } from '@/lib/rbac';
import { prisma } from '@/lib/prisma';
import { evaluateMixture, formatMixSummary } from '@/lib/rule-engine/evaluateMixture';
import type { MixtureInputs, RuleProfileDefinition } from '@/lib/rule-engine/types';
import { getCanonicalAppOrigin, getClientIp } from '@/lib/auth';
import { recordActivity } from '@/lib/audit';

const MAX_IMPORT_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_CSV_JSON_CHARS = 2 * 1024 * 1024; // 2 MB

interface ParsedImportRow {
  rowNumber: number;
  batchCode: string;
  title: string;
  profileKey: RuleProfileKey;
  totalUnits: number;
  inputs: MixtureInputs;
  status: BatchStatus;
  notes: string;
  score: number;
  suitability: string;
  valid: boolean;
  error?: string;
}

const ALLOWED_IMPORT_STATUSES = new Set<BatchStatus>([
  'DRAFT_PENDING_REVIEW',
  'CURING',
  'QC_INSPECTION',
  'VALIDATED_READY',
  'PARTIALLY_DEPLOYED',
  'FULLY_DEPLOYED',
  'ARCHIVED',
]);

function parseCsvText(csvText: string): Record<string, string>[] {
  const lines = csvText
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];

  const splitLine = (line: string): string[] => {
    const out: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        out.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    out.push(current.trim());
    return out;
  };

  const headers = splitLine(lines[0]);
  return lines.slice(1).map((line) => {
    const vals = splitLine(line);
    const obj: Record<string, string> = {};
    headers.forEach((h, idx) => {
      obj[h] = vals[idx] ?? '';
    });
    return obj;
  });
}

async function parseXlsxFile(file: File): Promise<Record<string, string>[]> {
  const wb = new ExcelJS.Workbook();
  const ab = await file.arrayBuffer();
  await wb.xlsx.load(ab);
  const sheet = wb.worksheets[0];
  if (!sheet) return [];

  const headers: string[] = [];
  const rows: Record<string, string>[] = [];

  sheet.eachRow((row, rowNumber) => {
    const values = Array.isArray(row.values) ? row.values.slice(1) : [];
    if (rowNumber === 1) {
      values.forEach((v) => headers.push(String(v ?? '').trim()));
    } else {
      const obj: Record<string, string> = {};
      headers.forEach((h, idx) => {
        obj[h] = String(values[idx] ?? '').trim();
      });
      if (Object.values(obj).some((v) => v.length > 0)) {
        rows.push(obj);
      }
    }
  });
  return rows;
}

export async function POST(req: NextRequest) {
  const auth = await requireApiSession(['FACULTY_RESEARCHER']);
  if (!auth.ok) return auth.response;

  try {
    const contentType = req.headers.get('content-type') || '';
    let rawRows: Record<string, string>[] = [];
    let dryRun = true;

    if (contentType.includes('multipart/form-data')) {
      const fd = await req.formData();
      dryRun = fd.get('dryRun') !== 'false';
      const file = fd.get('file');
      if (!(file instanceof File)) {
        return NextResponse.json(
          { error: 'Please upload a .csv or .xlsx logbook file.' },
          { status: 400 }
        );
      }
      if (file.size <= 0 || file.size > MAX_IMPORT_BYTES) {
        return NextResponse.json(
          { error: 'Uploaded logbook file must be non-empty and under 10 MB.' },
          { status: 400 }
        );
      }
      const lowerName = file.name.toLowerCase();
      if (!lowerName.endsWith('.xlsx') && !lowerName.endsWith('.csv')) {
        return NextResponse.json(
          { error: 'Supported logbook formats are .csv and .xlsx.' },
          { status: 400 }
        );
      }
      if (lowerName.endsWith('.xlsx')) {
        rawRows = await parseXlsxFile(file);
      } else {
        rawRows = parseCsvText(await file.text());
      }
    } else {
      const json = await req.json();
      dryRun = json.dryRun !== false;
      if (typeof json.csvText === 'string' && json.csvText.length > MAX_CSV_JSON_CHARS) {
        return NextResponse.json(
          { error: 'CSV text payload exceeds 2 MB limit.' },
          { status: 400 }
        );
      }
      rawRows = typeof json.csvText === 'string' ? parseCsvText(json.csvText) : [];
    }

    if (rawRows.length === 0) {
      return NextResponse.json(
        { error: 'No data rows found in uploaded logbook file.' },
        { status: 400 }
      );
    }
    if (rawRows.length > 200) {
      return NextResponse.json(
        { error: 'Maximum 200 historical batch rows per import upload.' },
        { status: 400 }
      );
    }

    const profiles = await prisma.mixtureRuleProfile.findMany();
    const profileMap = new Map(profiles.map((p) => [p.key, p]));
    const existingCodes = new Set(
      (await prisma.batch.findMany({ select: { batchCode: true } })).map((b) =>
        b.batchCode.toUpperCase()
      )
    );
    const seenInFile = new Set<string>();

    const preview: ParsedImportRow[] = rawRows.map((row, index) => {
      const rowNumber = index + 2;
      const batchCode = (row.batchCode || '').trim().toUpperCase();
      const title = (row.title || '').trim();
      const profileKey: RuleProfileKey =
        row.profileKey === 'TERRACOTTA_KILN' ? 'TERRACOTTA_KILN' : 'STABILIZED_CLAY';
      const totalUnits = Number(row.totalUnits || 20);
      const rawStatus = (row.status || 'VALIDATED_READY').trim().toUpperCase() as BatchStatus;
      const status: BatchStatus = ALLOWED_IMPORT_STATUSES.has(rawStatus)
        ? rawStatus
        : 'VALIDATED_READY';
      const notes = (row.notes || '').trim();

      const inputs: MixtureInputs =
        profileKey === 'TERRACOTTA_KILN'
          ? {
              taguiboClayPct: Number(row.taguiboClayPct || 67.0),
              calapaganClayPct: Number(row.calapaganClayPct || 3.9),
              fineSandPct: Number(row.fineSandPct || 3.9),
              waterPct: Number(row.waterPct || 25.2),
              kilnPeakTempC: Number(row.kilnPeakTempC || 1040),
              firingDurationHours: Number(row.firingDurationHours || 13),
            }
          : {
              clayBasePct: Number(row.clayBasePct || 0),
              portlandCementPct: Number(row.portlandCementPct || 0),
              volcanicAshPozzolanPct: Number(row.volcanicAshPozzolanPct || 0),
              coconutFiberPct: Number(row.coconutFiberPct || 0),
              curingDurationDays: Number(row.curingDurationDays || 0),
            };

      const profileRecord = profileMap.get(profileKey);
      const evaluation = evaluateMixture(
        inputs,
        (profileRecord?.rulesJson as unknown as RuleProfileDefinition) || profileKey
      );

      let error: string | undefined;
      if (!batchCode || batchCode.length < 4) {
        error = 'Missing or invalid batchCode (e.g., RT-2023-101).';
      } else if (existingCodes.has(batchCode)) {
        error = `Duplicate: ${batchCode} already exists in database.`;
      } else if (seenInFile.has(batchCode)) {
        error = `Duplicate: ${batchCode} appears multiple times in file.`;
      } else if (title.length < 3) {
        error = 'Title must be at least 3 characters.';
      } else if (!Number.isInteger(totalUnits) || totalUnits < 1) {
        error = 'totalUnits must be a positive integer.';
      } else if (Object.values(inputs).some((v) => !Number.isFinite(v))) {
        error = 'One or more mixture numbers are invalid.';
      }

      if (batchCode) seenInFile.add(batchCode);

      return {
        rowNumber,
        batchCode,
        title,
        profileKey,
        totalUnits,
        inputs,
        status,
        notes,
        score: evaluation.totalScore,
        suitability: evaluation.suitability,
        valid: !error,
        error,
      };
    });

    const validRows = preview.filter((r) => r.valid);
    const invalidRows = preview.filter((r) => !r.valid);

    if (dryRun) {
      return NextResponse.json({
        dryRun: true,
        totalRows: preview.length,
        validCount: validRows.length,
        invalidCount: invalidRows.length,
        rows: preview,
      });
    }

    if (validRows.length === 0) {
      return NextResponse.json(
        { error: 'No valid rows available to import.', rows: preview },
        { status: 400 }
      );
    }

    const origin = getCanonicalAppOrigin(req);

    const importedCodes: string[] = [];
    await prisma.$transaction(async (tx) => {
      for (const r of validRows) {
        const profileRecord = profileMap.get(r.profileKey)!;
        const evaluation = evaluateMixture(
          r.inputs,
          profileRecord.rulesJson as unknown as RuleProfileDefinition
        );

        await tx.batch.create({
          data: {
            batchCode: r.batchCode,
            title: r.title,
            profileId: profileRecord.id,
            profileKey: r.profileKey,
            status: r.status,
            totalUnits: r.totalUnits,
            deployedUnits: r.status === 'FULLY_DEPLOYED' ? r.totalUnits : 0,
            activeRevisionNumber: 1,
            latestMixScore: evaluation.totalScore,
            latestSuitability: evaluation.suitability,
            mixSummaryText: formatMixSummary(r.inputs, r.profileKey),
            qrPayloadUrl: `${origin}/scan/${r.batchCode}`,
            notes: r.notes || 'Imported from historical ACRPF logbook.',
            createdById: auth.user.id,
            validatedById: auth.user.id,
            validatedAt: new Date(),
            revisions: {
              create: {
                revisionNumber: 1,
                inputsJson: r.inputs as Prisma.InputJsonValue,
                evaluationJson: evaluation as unknown as Prisma.InputJsonValue,
                score: evaluation.totalScore,
                suitability: evaluation.suitability,
                ruleProfileVersion: profileRecord.version,
                createdById: auth.user.id,
              },
            },
          },
        });
        importedCodes.push(r.batchCode);
      }
    });

    await recordActivity({
      userId: auth.user.id,
      action: 'HISTORICAL_LOGBOOK_IMPORTED',
      category: 'CATALOG',
      entityType: 'Batch',
      summary: `Bulk imported ${importedCodes.length} historical ACRPF logbook batch(es): ${importedCodes.slice(0, 5).join(', ')}${importedCodes.length > 5 ? '...' : ''}.`,
      metadata: { importedCount: importedCodes.length, skippedCount: invalidRows.length },
      ipAddress: getClientIp(req),
    });

    return NextResponse.json(
      {
        dryRun: false,
        importedCount: importedCodes.length,
        skippedCount: invalidRows.length,
        importedCodes,
        rows: preview,
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof SyntaxError) {
      return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
    }
    console.error('Historical import error:', err);
    return NextResponse.json(
      { error: 'Unable to parse or import historical logbook file.' },
      { status: 500 }
    );
  }
}
