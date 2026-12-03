import { afterAll, describe, expect, it } from 'vitest';
import { PrismaClient } from '@prisma/client';
import ExcelJS from 'exceljs';
import { recalculateFacilityLedgers } from '@/lib/acrpf/ledgerMath';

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

describe('ReefTrack V2 — Phase 3 Real ACRPF Operations API Integration', () => {
  let createdBrickLogId: string | null = null;
  let createdClayLogId: string | null = null;
  let createdKilnRunId: string | null = null;
  let createdKilnBatchId: string | null = null;
  let createdDispatchId: string | null = null;

  afterAll(async () => {
    if (createdDispatchId) {
      await prisma.brickDispatch.delete({ where: { id: createdDispatchId } }).catch(() => {});
    }
    if (createdKilnRunId) {
      await prisma.kilnFiringRun.delete({ where: { id: createdKilnRunId } }).catch(() => {});
    }
    if (createdKilnBatchId) {
      await prisma.batch.delete({ where: { id: createdKilnBatchId } }).catch(() => {});
    }
    if (createdClayLogId) {
      await prisma.dailyClayMixLog.delete({ where: { id: createdClayLogId } }).catch(() => {});
    }
    if (createdBrickLogId) {
      await prisma.dailyBrickLog.delete({ where: { id: createdBrickLogId } }).catch(() => {});
    }
    await recalculateFacilityLedgers(prisma).catch(() => {});
    await prisma.$disconnect();
  });

  it('serves pre-seeded Oct 2025 – Jun 2026 ACRPF ledgers, Reyes/China kilns, physical audit & staff roster', async () => {
    const faculty = await loginAs('faculty@dorsu.edu.ph');
    expect(faculty.status).toBe(200);

    const brickRes = await fetch(`${BASE_URL}/api/acrpf/brick-logs`, {
      headers: { Cookie: faculty.cookie },
    });
    const brickData = await brickRes.json();
    expect(brickRes.status).toBe(200);
    expect(brickData.kpis.totalDaysLogged).toBeGreaterThanOrEqual(137);
    expect(brickData.kpis.latestAirDried).toBe(192);
    expect(brickData.kpis.latestFiredUsable).toBe(841);
    expect(brickData.kpis.latestOverallTotal).toBe(1033);

    const clayRes = await fetch(`${BASE_URL}/api/acrpf/clay-logs`, {
      headers: { Cookie: faculty.cookie },
    });
    const clayData = await clayRes.json();
    expect(clayRes.status).toBe(200);
    expect(clayData.kpis.totalDaysLogged).toBeGreaterThanOrEqual(75);

    const kilnRes = await fetch(`${BASE_URL}/api/acrpf/kiln-runs`, {
      headers: { Cookie: faculty.cookie },
    });
    const kilnData = await kilnRes.json();
    expect(kilnRes.status).toBe(200);
    expect(kilnData.comparison.REYES_SMALL.runs).toBeGreaterThanOrEqual(29);
    expect(kilnData.comparison.CHINA_LARGE.runs).toBeGreaterThanOrEqual(4);

    const auditRes = await fetch(`${BASE_URL}/api/acrpf/audits`, {
      headers: { Cookie: faculty.cookie },
    });
    const auditData = await auditRes.json();
    expect(auditRes.status).toBe(200);
    expect(auditData.audits.length).toBeGreaterThanOrEqual(1);
    expect(auditData.audits[0].goodWithoutSika).toBe(359);

    const rosterRes = await fetch(`${BASE_URL}/api/acrpf/roster`, {
      headers: { Cookie: faculty.cookie },
    });
    const rosterData = await rosterRes.json();
    expect(rosterRes.status).toBe(200);
    expect(rosterData.activeSchedule.slots).toHaveLength(15);
    expect(rosterData.today.slots).toHaveLength(3);
  });

  it('strictly blocks BFAR/LGU Officials (HTTP 403) on all ACRPF write endpoints while allowing reads', async () => {
    const bfar = await loginAs('bfar@davaooriental.gov.ph');
    expect(bfar.status).toBe(200);

    // Reads must succeed
    expect(
      (await fetch(`${BASE_URL}/api/acrpf/brick-logs`, { headers: { Cookie: bfar.cookie } })).status
    ).toBe(200);
    expect(
      (await fetch(`${BASE_URL}/api/acrpf/kiln-runs`, { headers: { Cookie: bfar.cookie } })).status
    ).toBe(200);
    expect(
      (await fetch(`${BASE_URL}/api/acrpf/dispatches`, { headers: { Cookie: bfar.cookie } })).status
    ).toBe(200);

    // Every single write endpoint MUST return 403 (awaited sequentially for pooled DB determinism)
    const writeAttempts = [
      { path: '/api/acrpf/brick-logs', body: { logDate: '2026-07-01', newlyPrinted: 20 } },
      {
        path: '/api/acrpf/clay-logs',
        body: { logDate: '2026-07-01', soakedClayKg: 200, preparedRtpKg: 200 },
      },
      {
        path: '/api/acrpf/kiln-runs',
        body: { firingDate: '2026-07-01', kilnType: 'REYES_SMALL', bricksLoaded: 29 },
      },
      {
        path: '/api/acrpf/dispatches',
        body: {
          dispatchDate: '2026-07-01',
          dispatchType: 'EXHIBIT_DISPLAY',
          destinationName: 'Unauthorized',
          quantityOut: 10,
        },
      },
      { path: '/api/acrpf/audits', body: { auditDate: '2026-07-01', airDriedCount: 100 } },
      { path: '/api/acrpf/roster', body: { templateType: 'FIVE_DAY_16' } },
    ];

    for (const attempt of writeAttempts) {
      const res = await fetch(`${BASE_URL}${attempt.path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: bfar.cookie },
        body: JSON.stringify(attempt.body),
      });
      expect(res.status).toBe(403);
    }
  });

  it('executes full ACRPF Shop-Floor Flow: Brick Log -> 8kg Clay Link -> Kiln Run auto-QR Batch -> Dispatch Return -> Roster Switch -> Multi-Sheet XLSX', async () => {
    const tech = await loginAs('technician@dorsu.edu.ph');
    const faculty = await loginAs('faculty@dorsu.edu.ph');
    expect(tech.status).toBe(200);
    expect(faculty.status).toBe(200);

    // 1. Technician logs a future brick day (2026-06-15): 20 printed -> airDried 192 + 20 = 212
    const bRes = await fetch(`${BASE_URL}/api/acrpf/brick-logs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: tech.cookie },
      body: JSON.stringify({
        logDate: '2026-06-15',
        newlyPrinted: 20,
        loadedToKiln: 0,
        dailyTarget: 20,
        downtimeTag: 'NONE',
        remarks: 'QA integration daily print check',
      }),
    });
    const bData = await bRes.json();
    expect(bRes.status).toBe(201);
    expect(bData.log.totalAirDried).toBe(212);
    expect(bData.log.dailyDeficit).toBe(0);
    createdBrickLogId = bData.log.id;

    // 2. Technician logs Clay RTP for same day: auto-links 20 * 8 = 160 kg used RTP!
    const cRes = await fetch(`${BASE_URL}/api/acrpf/clay-logs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: tech.cookie },
      body: JSON.stringify({
        logDate: '2026-06-15',
        soakedClayKg: 250,
        preparedRtpKg: 200,
        remarks: 'QA RTP mass-balance test',
      }),
    });
    const cData = await cRes.json();
    expect(cRes.status).toBe(201);
    expect(cData.log.usedRtpKg).toBe(160);
    expect(cData.log.kgPerBrickEfficiency).toBe(8);
    createdClayLogId = cData.log.id;

    // 3. Faculty logs China Kiln run -> auto-creates QR-tracked Batch & syncs Sika count
    const kRes = await fetch(`${BASE_URL}/api/acrpf/kiln-runs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: faculty.cookie },
      body: JSON.stringify({
        firingDate: '2026-06-15',
        kilnType: 'CHINA_LARGE',
        bricksLoaded: 120,
        hairlineCracks: 3,
        majorCracks: 1,
        peakTempC: 1040,
        firingHours: 13,
        sikaPreFilledCount: 10,
        autoCreateQrBatch: true,
        firingCurveNotes: 'QA China kiln auto-QR test',
      }),
    });
    const kData = await kRes.json();
    expect(kRes.status).toBe(201);
    expect(kData.run.goodBricks).toBe(116);
    expect(kData.batch.batchCode).toMatch(/^RT-CHINA-2026-/);
    createdKilnRunId = kData.run.id;
    createdKilnBatchId = kData.batch.id;

    // 4. Record Exhibit Dispatch & Reconcile Return
    const dRes = await fetch(`${BASE_URL}/api/acrpf/dispatches`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: faculty.cookie },
      body: JSON.stringify({
        dispatchDate: '2026-06-15',
        dispatchType: 'EXHIBIT_DISPLAY',
        destinationName: 'Mati City Science Fair QA',
        recipientName: 'QA Team',
        quantityOut: 12,
        batchId: createdKilnBatchId,
      }),
    });
    const dData = await dRes.json();
    expect(dRes.status).toBe(201);
    createdDispatchId = dData.dispatch.id;

    const rRes = await fetch(`${BASE_URL}/api/acrpf/dispatches/${createdDispatchId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: faculty.cookie },
      body: JSON.stringify({
        quantityReturned: 10,
        damagedOnReturn: 1,
        retainedByRecipient: 2,
        returnDate: '2026-06-18',
      }),
    });
    expect(rRes.status).toBe(200);
    expect((await rRes.json()).dispatch.quantityReturned).toBe(10);

    // 5. Switch Staff Roster to FIVE_DAY_16 then back to FOUR_DAY_WFH_20
    const sw1 = await fetch(`${BASE_URL}/api/acrpf/roster`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: faculty.cookie },
      body: JSON.stringify({ templateType: 'FIVE_DAY_16' }),
    });
    expect(sw1.status).toBe(200);
    expect((await sw1.json()).activeSchedule.dailyBrickTarget).toBe(16);

    const sw2 = await fetch(`${BASE_URL}/api/acrpf/roster`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: faculty.cookie },
      body: JSON.stringify({ templateType: 'FOUR_DAY_WFH_20' }),
    });
    expect(sw2.status).toBe(200);
    expect((await sw2.json()).activeSchedule.dailyBrickTarget).toBe(20);

    // 6. Verify ACRPF Operations Analytics + Multi-sheet XLSX Export includes new ACRPF tabs
    const opsAnRes = await fetch(`${BASE_URL}/api/acrpf/analytics`, {
      headers: { Cookie: faculty.cookie },
    });
    const opsAn = await opsAnRes.json();
    expect(opsAnRes.status).toBe(200);
    expect(opsAn.downtimePareto.length).toBeGreaterThan(0);

    const xlsxRes = await fetch(`${BASE_URL}/api/reports/export/xlsx`, {
      headers: { Cookie: faculty.cookie },
    });
    expect(xlsxRes.status).toBe(200);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(Buffer.from(await xlsxRes.arrayBuffer()) as unknown as Parameters<typeof wb.xlsx.load>[0]);
    const sheetNames = wb.worksheets.map((w) => w.name);
    expect(sheetNames).toContain('Brick Production Ledger');
    expect(sheetNames).toContain('Clay & RTP Mass-Balance');
    expect(sheetNames).toContain('Kiln Firing Runs');
    expect(sheetNames).toContain('Staff Rotation Roster');
  }, 25_000);
});
