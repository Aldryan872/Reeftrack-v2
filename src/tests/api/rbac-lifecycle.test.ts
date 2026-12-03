import { afterAll, describe, expect, it } from 'vitest';
import { PrismaClient } from '@prisma/client';

const BASE_URL = process.env.TEST_BASE_URL || 'http://127.0.0.1:3005';
const prisma = new PrismaClient();

async function loginAs(email: string, password = 'ReefTrack2026!') {
  const res = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const setCookie = res.headers.get('set-cookie') || '';
  const cookiePair = setCookie.split(';')[0];
  const body = await res.json();
  return { status: res.status, cookie: cookiePair, body, headers: res.headers };
}

describe('ReefTrack V2 — Publish-Ready Security, RBAC & Full Lifecycle Integration', () => {
  const createdBatchIds: string[] = [];
  const createdUserIds: string[] = [];
  let createdAuditId: string | null = null;
  let createdSusId: string | null = null;
  const rateLimitTestEmail = `ratelimit.test.${Date.now()}@dorsu.edu.ph`;

  afterAll(async () => {
    if (createdAuditId) {
      await prisma.regulatoryAudit
        .delete({ where: { id: createdAuditId } })
        .catch(() => {});
    }
    if (createdSusId) {
      await prisma.susEvaluationResponse
        .delete({ where: { id: createdSusId } })
        .catch(() => {});
    }
    for (const id of createdBatchIds) {
      await prisma.batch.delete({ where: { id } }).catch(() => {});
    }
    for (const id of createdUserIds) {
      await prisma.user.delete({ where: { id } }).catch(() => {});
    }
    await prisma.loginHistory
      .deleteMany({ where: { emailAttempted: rateLimitTestEmail } })
      .catch(() => {});
    await prisma.$disconnect();
  });

  it('connects to PostgreSQL via GET /api/health', async () => {
    const res = await fetch(`${BASE_URL}/api/health`);
    const data = await res.json();
    expect(res.status).toBe(200);
    expect(data.database).toBe('connected');
    expect(data.batchCount).toBeGreaterThanOrEqual(8);
  });

  it('blocks PENDING_APPROVAL accounts from signing in', async () => {
    const res = await loginAs('pending.tech@dorsu.edu.ph');
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('PENDING_APPROVAL');
  });

  it('enforces stateless PostgreSQL brute-force rate limiting (HTTP 429 after 5 failed attempts)', async () => {
    for (let i = 0; i < 5; i++) {
      const attempt = await loginAs(rateLimitTestEmail, 'WrongPass123!');
      expect(attempt.status).toBe(401);
    }
    const blocked = await loginAs(rateLimitTestEmail, 'WrongPass123!');
    expect(blocked.status).toBe(429);
    expect(blocked.body.code).toBe('RATE_LIMITED');
    expect(Number(blocked.headers.get('retry-after'))).toBeGreaterThan(0);

    // Clear test-only failed login records immediately so subsequent localhost tests are not IP-throttled
    await prisma.loginHistory.deleteMany({ where: { emailAttempted: rateLimitTestEmail } });
  });

  it('enforces strict BFAR/LGU read-only RBAC on production writes while allowing immutable audits', async () => {
    const bfar = await loginAs('bfar@davaooriental.gov.ph');
    expect(bfar.status).toBe(200);
    expect(bfar.cookie).toContain('reeftrack_session=');

    const createBatchRes = await fetch(`${BASE_URL}/api/batches`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: bfar.cookie },
      body: JSON.stringify({
        title: 'Unauthorized BFAR Batch',
        profileKey: 'STABILIZED_CLAY',
        totalUnits: 10,
        inputs: {
          clayBasePct: 60,
          portlandCementPct: 18,
          volcanicAshPozzolanPct: 10,
          coconutFiberPct: 6,
          curingDurationDays: 24,
        },
      }),
    });
    expect(createBatchRes.status).toBe(403);

    const ruleRes = await fetch(`${BASE_URL}/api/rules/profiles/STABILIZED_CLAY`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: bfar.cookie },
      body: JSON.stringify({}),
    });
    expect(ruleRes.status).toBe(403);

    const listRes = await fetch(`${BASE_URL}/api/batches`, {
      headers: { Cookie: bfar.cookie },
    });
    const listData = await listRes.json();
    expect(listRes.status).toBe(200);
    expect(listData.pagination.total).toBeGreaterThanOrEqual(4);
    const sampleBatch = listData.batches[0];

    const auditRes = await fetch(`${BASE_URL}/api/audits`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: bfar.cookie },
      body: JSON.stringify({
        batchId: sampleBatch.id,
        attestationStatus: 'COMPLIANT_VERIFIED',
        remarks: 'Automated RBAC integration compliance check.',
      }),
    });
    const auditData = await auditRes.json();
    expect(auditRes.status).toBe(201);
    createdAuditId = auditData.audit.id;
  });

  it('issues 1-hour SHA-256 reset token, completes password reset, and rejects token reuse', async () => {
    const faculty = await loginAs('faculty@dorsu.edu.ph');
    expect(faculty.status).toBe(200);

    const tempEmail = `reset.qa.${Date.now()}@dorsu.edu.ph`;
    const provRes = await fetch(`${BASE_URL}/api/users`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: faculty.cookie },
      body: JSON.stringify({
        fullName: 'Reset QA Technician',
        email: tempEmail,
        password: 'InitialPassword2026!',
        role: 'STUDENT_TECHNICIAN',
        organization: 'DOrSU QA',
      }),
    });
    const provData = await provRes.json();
    expect(provRes.status).toBe(201);
    createdUserIds.push(provData.user.id);

    const linkRes = await fetch(`${BASE_URL}/api/users/${provData.user.id}/reset-link`, {
      method: 'POST',
      headers: { Cookie: faculty.cookie },
    });
    const linkData = await linkRes.json();
    expect(linkRes.status).toBe(201);
    expect(linkData.token).toHaveLength(64);

    // Complete password reset with token
    const completeRes = await fetch(`${BASE_URL}/api/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        token: linkData.token,
        newPassword: 'UpdatedPassword2026!',
      }),
    });
    expect(completeRes.status).toBe(200);

    // Reusing the same token MUST fail (400)
    const reuseRes = await fetch(`${BASE_URL}/api/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        token: linkData.token,
        newPassword: 'AnotherPassword2026!',
      }),
    });
    expect(reuseRes.status).toBe(400);

    // New password logs in cleanly
    const newLogin = await loginAs(tempEmail, 'UpdatedPassword2026!');
    expect(newLogin.status).toBe(200);
  });

  it('executes Draft -> Approve -> Edit -> Curing -> Tech QC -> Faculty Validate QC -> Partial Deploy -> Overflow -> QR Scan -> Logbook Import -> SUS -> XLSX', async () => {
    const tech = await loginAs('technician@dorsu.edu.ph');
    const faculty = await loginAs('faculty@dorsu.edu.ph');
    expect(tech.status).toBe(200);
    expect(faculty.status).toBe(200);

    // 1. Technician creates suboptimal draft batch
    const draftRes = await fetch(`${BASE_URL}/api/batches`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: tech.cookie },
      body: JSON.stringify({
        title: 'Integration Test Batch — Pujada Bay',
        profileKey: 'STABILIZED_CLAY',
        totalUnits: 10,
        inputs: {
          clayBasePct: 50,
          portlandCementPct: 28,
          volcanicAshPozzolanPct: 4,
          coconutFiberPct: 5,
          curingDurationDays: 12,
        },
      }),
    });
    const draftData = await draftRes.json();
    expect(draftRes.status).toBe(201);
    expect(draftData.batch.status).toBe('DRAFT_PENDING_REVIEW');
    const batchId = draftData.batch.id;
    const batchCode = draftData.batch.batchCode;
    createdBatchIds.push(batchId);

    // 2. Faculty edits batch metadata (PATCH) and approves draft
    const editRes = await fetch(`${BASE_URL}/api/batches/${batchId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: faculty.cookie },
      body: JSON.stringify({ title: 'Integration Test Batch — Edited Title' }),
    });
    expect(editRes.status).toBe(200);
    expect((await editRes.json()).batch.title).toBe(
      'Integration Test Batch — Edited Title'
    );

    const approveRes = await fetch(`${BASE_URL}/api/batches/${batchId}/approve-draft`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: faculty.cookie },
      body: JSON.stringify({ decision: 'APPROVE' }),
    });
    expect(approveRes.status).toBe(200);

    // 3. Technician logs curing -> QC_INSPECTION & encodes QC PASSED (PENDING_REVIEW)
    const cureRes = await fetch(`${BASE_URL}/api/batches/${batchId}/curing-logs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: tech.cookie },
      body: JSON.stringify({
        stage: 'WET_CURING',
        dayNumber: 24,
        moistureOrTempNotes: 'Cure complete.',
        markReadyForQc: true,
      }),
    });
    expect(cureRes.status).toBe(201);

    const techQcRes = await fetch(`${BASE_URL}/api/batches/${batchId}/qc-inspections`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: tech.cookie },
      body: JSON.stringify({
        result: 'PASSED',
        surfaceIntegrity: 'Solid matrix',
        structuralNotes: 'Awaiting Faculty sign-off.',
      }),
    });
    const techQcData = await techQcRes.json();
    expect(techQcRes.status).toBe(201);
    expect(techQcData.inspection.validationStatus).toBe('PENDING_REVIEW');

    // 4. Faculty validates Technician's QC inspection in 1 click -> VALIDATED_READY
    const valQcRes = await fetch(
      `${BASE_URL}/api/qc-inspections/${techQcData.inspection.id}/validate`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Cookie: faculty.cookie },
        body: JSON.stringify({ decision: 'APPROVE' }),
      }
    );
    expect(valQcRes.status).toBe(200);
    expect((await valQcRes.json()).batch.status).toBe('VALIDATED_READY');

    // 5. Partial deployment (6/10) + Overflow (5 > 4 remaining) rejected
    const depRes = await fetch(`${BASE_URL}/api/deployments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: tech.cookie },
      body: JSON.stringify({
        batchId,
        siteName: 'Pujada Bay — Integration Pin',
        municipality: 'City of Mati',
        latitude: 6.915,
        longitude: 126.23,
        waterDepthMeters: 8.5,
        unitsDeployed: 6,
        deploymentDate: '2026-11-24',
      }),
    });
    expect(depRes.status).toBe(201);

    const overflowRes = await fetch(`${BASE_URL}/api/deployments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: tech.cookie },
      body: JSON.stringify({
        batchId,
        siteName: 'Overflow Attempt',
        municipality: 'City of Mati',
        latitude: 6.916,
        longitude: 126.231,
        unitsDeployed: 5,
        deploymentDate: '2026-11-24',
      }),
    });
    expect(overflowRes.status).toBe(400);

    // 6. QR Generation + QR Scan Telemetry
    const qrRes = await fetch(`${BASE_URL}/api/batches/${batchCode}/qr`, {
      headers: { Cookie: faculty.cookie },
    });
    expect(qrRes.status).toBe(200);
    expect((await qrRes.json()).dataUrl).toMatch(/^data:image\/png;base64,/);

    const scanRes = await fetch(`${BASE_URL}/api/batches/${batchCode}/scan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: tech.cookie },
      body: JSON.stringify({ source: 'CAMERA' }),
    });
    expect(scanRes.status).toBe(201);

    // 7. Historical 2022+ Logbook CSV Dry-Run & Import
    const importCode = `RT-2023-T${String(Date.now()).slice(-4)}`;
    const csvText = [
      'batchCode,title,profileKey,totalUnits,clayBasePct,portlandCementPct,volcanicAshPozzolanPct,coconutFiberPct,curingDurationDays,status,notes',
      `${importCode},Historical Logbook QA Batch,STABILIZED_CLAY,18,60,18,10,6,24,VALIDATED_READY,Migrated from 2023 logbook`,
    ].join('\n');

    const dryRes = await fetch(`${BASE_URL}/api/batches/import`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: faculty.cookie },
      body: JSON.stringify({ csvText, dryRun: true }),
    });
    const dryData = await dryRes.json();
    expect(dryRes.status).toBe(200);
    expect(dryData.validCount).toBe(1);

    const commitRes = await fetch(`${BASE_URL}/api/batches/import`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: faculty.cookie },
      body: JSON.stringify({ csvText, dryRun: false }),
    });
    const commitData = await commitRes.json();
    expect(commitRes.status).toBe(201);
    expect(commitData.importedCount).toBe(1);

    const importedLookup = await fetch(`${BASE_URL}/api/batches/${importCode}`, {
      headers: { Cookie: faculty.cookie },
    });
    expect(importedLookup.status).toBe(200);
    const importedLookupData = await importedLookup.json();
    if (importedLookupData.batch?.id) {
      createdBatchIds.push(importedLookupData.batch.id);
    }

    // 8. 10-Item Brooke SUS Evaluation + Chapter IV CSV Export
    const susRes = await fetch(`${BASE_URL}/api/evaluations/sus`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: tech.cookie },
      body: JSON.stringify({
        answers: [5, 1, 5, 2, 5, 1, 4, 2, 5, 2],
        qualitativeNotes: 'Integration QA SUS submission.',
      }),
    });
    const susData = await susRes.json();
    expect(susRes.status).toBe(201);
    expect(susData.susScore).toBe(90);
    createdSusId = susData.evaluation.id;

    const susCsvRes = await fetch(`${BASE_URL}/api/evaluations/sus?format=csv`, {
      headers: { Cookie: faculty.cookie },
    });
    expect(susCsvRes.status).toBe(200);
    expect(await susCsvRes.text()).toContain('SUS_Score,Target_75_Met');

    // 9. Filtered Excel (.xlsx) Export
    const xlsxRes = await fetch(
      `${BASE_URL}/api/reports/export/xlsx?profile=STABILIZED_CLAY`,
      { headers: { Cookie: faculty.cookie } }
    );
    expect(xlsxRes.status).toBe(200);
    const buf = new Uint8Array(await xlsxRes.arrayBuffer());
    expect(buf[0]).toBe(0x50);
    expect(buf[1]).toBe(0x4b);
  }, 20_000);
});
