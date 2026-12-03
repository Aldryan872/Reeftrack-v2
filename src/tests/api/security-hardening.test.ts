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
  return { status: res.status, cookie: cookiePair, body };
}

describe('ReefTrack V2 — Security Hardening, BOLA & State-Machine Regression Suite', () => {
  const createdBatchIds: string[] = [];
  const createdUserIds: string[] = [];

  afterAll(async () => {
    for (const id of createdBatchIds) {
      await prisma.batch.delete({ where: { id } }).catch(() => {});
    }
    for (const id of createdUserIds) {
      await prisma.user.delete({ where: { id } }).catch(() => {});
    }
    await prisma.$disconnect();
  });

  it('rejects spoofed HTML upload payloads (CRIT-01) and path traversal on /api/uploads', async () => {
    const faculty = await loginAs('faculty@dorsu.edu.ph');
    expect(faculty.status).toBe(200);

    const depRes = await fetch(`${BASE_URL}/api/deployments`, {
      headers: { Cookie: faculty.cookie },
    });
    const depData = await depRes.json();
    const depId = depData.deployments?.[0]?.id;
    expect(depId).toBeTruthy();

    const fd = new FormData();
    fd.append('deploymentId', depId);
    fd.append('monitoringDate', '2026-11-26');
    fd.append('structuralCondition', 'INTACT');
    fd.append('reefHealthStatus', 'GOOD');
    fd.append('fieldNotes', 'Security upload rejection test');
    const htmlBlob = new File(['<html><script>alert(1)</script></html>'], 'xss.html', {
      type: 'image/png',
    });
    fd.append('photos', htmlBlob);

    const uploadRes = await fetch(`${BASE_URL}/api/monitoring`, {
      method: 'POST',
      headers: { Cookie: faculty.cookie },
      body: fd,
    });
    expect(uploadRes.status).toBe(400);

    const traversalRes = await fetch(`${BASE_URL}/api/uploads/..%2F..%2Fpackage.json`, {
      headers: { Cookie: faculty.cookie },
    });
    expect(traversalRes.status).toBe(400);
  });

  it('blocks unvalidated dispatch QC-bypass (CRIT-03) and enforces batch state-machine guards (HIGH-04)', async () => {
    const tech = await loginAs('technician@dorsu.edu.ph');
    const faculty = await loginAs('faculty@dorsu.edu.ph');
    expect(tech.status).toBe(200);
    expect(faculty.status).toBe(200);

    // Technician creates DRAFT_PENDING_REVIEW batch
    const draftRes = await fetch(`${BASE_URL}/api/batches`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: tech.cookie },
      body: JSON.stringify({
        title: 'Security Guard Draft Batch',
        profileKey: 'TERRACOTTA_KILN',
        totalUnits: 12,
        inputs: {
          taguiboClayPct: 67.0,
          calapaganClayPct: 3.9,
          fineSandPct: 3.9,
          waterPct: 25.2,
          kilnPeakTempC: 1040,
          firingDurationHours: 13,
        },
      }),
    });
    const draftData = await draftRes.json();
    expect(draftRes.status).toBe(201);
    const draftId = draftData.batch.id;
    const draftCode = draftData.batch.batchCode;
    createdBatchIds.push(draftId);

    // CRIT-03: Dispatch with GPS pin against unvalidated draft batch MUST fail (400)
    const bypassDispatchRes = await fetch(`${BASE_URL}/api/acrpf/dispatches`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: tech.cookie },
      body: JSON.stringify({
        dispatchDate: '2026-11-26',
        dispatchType: 'PUJADA_DEPLOYMENT',
        destinationName: 'Unauthorized Draft Pin',
        quantityOut: 5,
        batchId: draftId,
        latitude: 6.912,
        longitude: 126.225,
      }),
    });
    expect(bypassDispatchRes.status).toBe(400);

    // HIGH-04: Technician cannot skip Faculty draft approval via markReadyForQc: true
    const bypassQcRes = await fetch(`${BASE_URL}/api/batches/${draftId}/curing-logs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: tech.cookie },
      body: JSON.stringify({
        stage: 'WET_CURING',
        dayNumber: 5,
        moistureOrTempNotes: 'Attempting to skip Faculty approval.',
        markReadyForQc: true,
      }),
    });
    expect(bypassQcRes.status).toBe(400);

    // HIGH-01: BFAR Official cannot access QR, scan, or attest this unvalidated draft batch
    const bfar = await loginAs('bfar@davaooriental.gov.ph');
    expect(bfar.status).toBe(200);

    const qrRes = await fetch(`${BASE_URL}/api/batches/${draftCode}/qr`, {
      headers: { Cookie: bfar.cookie },
    });
    expect(qrRes.status).toBe(403);

    const scanRes = await fetch(`${BASE_URL}/api/batches/${draftCode}/scan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: bfar.cookie },
      body: JSON.stringify({ source: 'MANUAL' }),
    });
    expect(scanRes.status).toBe(403);

    const auditDraftRes = await fetch(`${BASE_URL}/api/audits`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: bfar.cookie },
      body: JSON.stringify({
        batchId: draftId,
        attestationStatus: 'COMPLIANT_VERIFIED',
        remarks: 'Attempt to attest draft batch.',
      }),
    });
    expect(auditDraftRes.status).toBe(403);

    // HIGH-04: Revising an already FULLY_DEPLOYED batch MUST fail (400)
    const deployedListRes = await fetch(`${BASE_URL}/api/batches?status=FULLY_DEPLOYED`, {
      headers: { Cookie: faculty.cookie },
    });
    const deployedData = await deployedListRes.json();
    const deployedBatch = deployedData.batches?.[0];
    if (deployedBatch) {
      const reviseDeployedRes = await fetch(
        `${BASE_URL}/api/batches/${deployedBatch.id}/revise-mixture`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: faculty.cookie },
          body: JSON.stringify({
            inputs: {
              taguiboClayPct: 67.0,
              calapaganClayPct: 3.9,
              fineSandPct: 3.9,
              waterPct: 25.2,
              kilnPeakTempC: 1040,
              firingDurationHours: 13,
            },
            reasonForRevision: 'Should be rejected for deployed batch.',
          }),
        }
      );
      expect(reviseDeployedRes.status).toBe(400);
    }
  });

  it('enforces BFAR scope on activity-logs, login-history & auth on /api/rules/* (HIGH-01)', async () => {
    const anonProfiles = await fetch(`${BASE_URL}/api/rules/profiles`);
    expect(anonProfiles.status).toBe(401);

    const anonEvaluate = await fetch(`${BASE_URL}/api/rules/evaluate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ profileKey: 'TERRACOTTA_KILN', inputs: {} }),
    });
    expect(anonEvaluate.status).toBe(401);

    const bfar = await loginAs('bfar@davaooriental.gov.ph');
    expect(bfar.status).toBe(200);

    const actRes = await fetch(`${BASE_URL}/api/activity-logs`, {
      headers: { Cookie: bfar.cookie },
    });
    expect(actRes.status).toBe(200);
    const actData = await actRes.json();
    const forbiddenActions = new Set([
      'PASSWORD_RESET_REQUESTED',
      'PASSWORD_RESET_LINK_ISSUED',
      'ACCESS_REQUEST_SUBMITTED',
    ]);
    for (const log of actData.logs ?? []) {
      expect(forbiddenActions.has(log.action)).toBe(false);
    }

    const histRes = await fetch(`${BASE_URL}/api/login-history`, {
      headers: { Cookie: bfar.cookie },
    });
    expect(histRes.status).toBe(200);
    const histData = await histRes.json();
    for (const rec of histData.records ?? []) {
      expect(rec.userId).toBe(bfar.body.user.id);
    }
  });

  it('revokes prior JWT cookies immediately upon password change (HIGH-03)', async () => {
    const faculty = await loginAs('faculty@dorsu.edu.ph');
    expect(faculty.status).toBe(200);

    const tempEmail = `revoke.qa.${Date.now()}@dorsu.edu.ph`;
    const provRes = await fetch(`${BASE_URL}/api/users`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: faculty.cookie },
      body: JSON.stringify({
        fullName: 'Session Revocation QA Tech',
        email: tempEmail,
        password: 'OldPassword2026!',
        role: 'STUDENT_TECHNICIAN',
        organization: 'DOrSU QA',
      }),
    });
    const provData = await provRes.json();
    expect(provRes.status).toBe(201);
    createdUserIds.push(provData.user.id);

    const sessionA = await loginAs(tempEmail, 'OldPassword2026!');
    expect(sessionA.status).toBe(200);

    const changeRes = await fetch(`${BASE_URL}/api/auth/change-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: sessionA.cookie },
      body: JSON.stringify({
        currentPassword: 'OldPassword2026!',
        newPassword: 'NewPassword2026!',
      }),
    });
    expect(changeRes.status).toBe(200);
    const freshCookie = (changeRes.headers.get('set-cookie') || '').split(';')[0];
    expect(freshCookie).toContain('reeftrack_session=');

    // Stale Cookie A MUST now return 401
    const staleAttempt = await fetch(`${BASE_URL}/api/batches`, {
      headers: { Cookie: sessionA.cookie },
    });
    expect(staleAttempt.status).toBe(401);

    // Fresh cookie remains valid (200)
    const freshAttempt = await fetch(`${BASE_URL}/api/batches`, {
      headers: { Cookie: freshCookie },
    });
    expect(freshAttempt.status).toBe(200);
  });

  it('imports Phase-3 TERRACOTTA_KILN CSV rows at 100/100 OPTIMAL (HIGH-05) and rejects invalid query params (MED-03)', async () => {
    const faculty = await loginAs('faculty@dorsu.edu.ph');
    expect(faculty.status).toBe(200);

    const terraCode = `RT-2025-T${String(Date.now()).slice(-4)}`;
    const csvText = [
      'batchCode,title,profileKey,totalUnits,taguiboClayPct,calapaganClayPct,fineSandPct,waterPct,kilnPeakTempC,firingDurationHours,status,notes',
      `${terraCode},Historical Terracotta Phase-3 QA,TERRACOTTA_KILN,29,67.0,3.9,3.9,25.2,1040,13,VALIDATED_READY,Phase 3 Terracotta importer check`,
    ].join('\n');

    const dryRes = await fetch(`${BASE_URL}/api/batches/import`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: faculty.cookie },
      body: JSON.stringify({ csvText, dryRun: true }),
    });
    const dryData = await dryRes.json();
    expect(dryRes.status).toBe(200);
    expect(dryData.validCount).toBe(1);
    expect(dryData.rows[0].score).toBe(100);
    expect(dryData.rows[0].suitability).toBe('OPTIMAL');

    const commitRes = await fetch(`${BASE_URL}/api/batches/import`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: faculty.cookie },
      body: JSON.stringify({ csvText, dryRun: false }),
    });
    const commitData = await commitRes.json();
    expect(commitRes.status).toBe(201);
    expect(commitData.importedCount).toBe(1);

    const lookup = await fetch(`${BASE_URL}/api/batches/${terraCode}`, {
      headers: { Cookie: faculty.cookie },
    });
    const lookupData = await lookup.json();
    if (lookupData.batch?.id) {
      createdBatchIds.push(lookupData.batch.id);
    }

    // MED-03 query parameter validation
    const badBatchesRes = await fetch(`${BASE_URL}/api/batches?status=INVALID&page=abc`, {
      headers: { Cookie: faculty.cookie },
    });
    expect(badBatchesRes.status).toBe(400);

    const badBrickLimitRes = await fetch(`${BASE_URL}/api/acrpf/brick-logs?limit=notanumber`, {
      headers: { Cookie: faculty.cookie },
    });
    expect(badBrickLimitRes.status).toBe(400);

    const opsActivityRes = await fetch(`${BASE_URL}/api/activity-logs?category=OPERATIONS`, {
      headers: { Cookie: faculty.cookie },
    });
    expect(opsActivityRes.status).toBe(200);
    const opsActivityData = await opsActivityRes.json();
    for (const log of opsActivityData.logs ?? []) {
      expect(log.category).toBe('OPERATIONS');
    }
  });
});
