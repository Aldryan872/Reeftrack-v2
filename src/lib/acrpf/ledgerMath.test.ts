import { describe, expect, it } from 'vitest';
import ExcelJS from 'exceljs';
import {
  classifyDowntimeTags,
  computeBrickLedgerSeries,
  computeClayLedgerSeries,
  normalizeUtcDate,
} from './ledgerMath';
import { parseAcrpfWorkbookBuffer } from './parseWorkbook';

describe('ACRPF Deterministic Ledger Math & Workbook Auto-Repair', () => {
  it('computes exact running brick balances, negative deficits, and honors physical audit anchors', () => {
    const computed = computeBrickLedgerSeries(
      [
        {
          logDate: normalizeUtcDate('2026-05-12'),
          newlyPrinted: 15,
          loadedToKiln: 0,
          reclaimedNewlyPrinted: 0,
          reclaimedAirDried: 0,
          deployedOrDelivered: 0,
          crackedOrDamaged: 0,
          dailyTarget: 20,
          openingAirDried: 451,
          openingFired: 775,
        },
        {
          logDate: normalizeUtcDate('2026-05-13'),
          newlyPrinted: 18,
          loadedToKiln: 193,
          reclaimedNewlyPrinted: 0,
          reclaimedAirDried: 0,
          deployedOrDelivered: 0,
          crackedOrDamaged: 14,
          dailyTarget: 20,
        },
        {
          logDate: normalizeUtcDate('2026-05-14'),
          newlyPrinted: 0,
          loadedToKiln: 0,
          reclaimedNewlyPrinted: 0,
          reclaimedAirDried: 0,
          deployedOrDelivered: 0,
          crackedOrDamaged: 0,
          dailyTarget: 20,
          actualCountAirDried: 300,
          actualCountFired: 950,
        },
      ],
      451,
      775
    );

    expect(computed[0].totalAirDried).toBe(466);
    expect(computed[0].dailyDeficit).toBe(-5);

    // Day 2: 466 + 18 - 193 = 291 air dried; 775 + 193 - 14 = 954 fired
    expect(computed[1].totalAirDried).toBe(291);
    expect(computed[1].totalFiredUsable).toBe(954);
    expect(computed[1].overallTotal).toBe(1245);
    expect(computed[1].dailyDeficit).toBe(-2);

    // Day 3: Physical count anchor takes over cleanly
    expect(computed[2].totalAirDried).toBe(300);
    expect(computed[2].totalFiredUsable).toBe(950);
    expect(computed[2].overallTotal).toBe(1250);
  });

  it('auto-links 8 kg/brick RTP clay consumption and flags abnormal kg/brick efficiency alerts', () => {
    const printedByDate = new Map<string, number>([
      ['2026-02-02', 12],
      ['2026-02-03', 10],
    ]);

    const computed = computeClayLedgerSeries(
      [
        {
          logDate: normalizeUtcDate('2026-02-02'),
          soakedClayKg: 200,
          soakedReclaimedKg: 0,
          preparedRtpKg: 180,
          reclaimedRtpKg: 0,
        },
        {
          logDate: normalizeUtcDate('2026-02-03'),
          soakedClayKg: 100,
          soakedReclaimedKg: 0,
          preparedRtpKg: 200,
          reclaimedRtpKg: 0,
          usedRtpKgOverride: 130, // 13 kg/brick -> should trigger alert!
        },
      ],
      printedByDate,
      80,
      0
    );

    // Day 1: auto used = 12 * 8 = 96 kg; remaining RTP = 180 - 96 = 84 kg; eff = 8.0 (no alert)
    expect(computed[0].usedRtpKg).toBe(96);
    expect(computed[0].remainingRtpKg).toBe(84);
    expect(computed[0].kgPerBrickEfficiency).toBe(8);
    expect(computed[0].efficiencyAlert).toBe(false);

    // Day 2: available = 84 + 200 = 284; used override = 130 -> 13 kg/brick -> efficiencyAlert true
    expect(computed[1].totalAvailableRtpKg).toBe(284);
    expect(computed[1].remainingRtpKg).toBe(154);
    expect(computed[1].kgPerBrickEfficiency).toBe(13);
    expect(computed[1].efficiencyAlert).toBe(true);
  });

  it('classifies real ACRPF shop-floor remarks into structured downtime root-cause tags', () => {
    expect(
      classifyDowntimeTags('printer #2 has technical problem: coupling of the "EXTR" motor was damaged').primary
    ).toBe('MOTOR_COUPLING_DAMAGE');
    expect(classifyDowntimeTags('brown out occured on afternoon 4pm').primary).toBe('BROWNOUT');
    expect(
      classifyDowntimeTags('no printing due to insufficient ply board for base').primary
    ).toBe('INSUFFICIENT_BASE_BOARDS');
    expect(classifyDowntimeTags('WORK SUSPENDED DUE TO HEAVY RAIN').primary).toBe(
      'HEAVY_RAIN_WEATHER'
    );
    expect(classifyDowntimeTags('Shipping extra bricks to Mati').primary).toBe('NONE');
    expect(classifyDowntimeTags('3D printer pin problem during extrusion').primary).toBe(
      'PIN_EXTRUDER_ISSUE'
    );
  });

  it('auto-repairs year typos, date-coerced deficits, #VALUE! errors, and dual-kiln splits in .xlsx workbooks', async () => {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('2026 v. INVENTORY OF BRICKS');
    ws.addRow([
      'Date',
      'Newly Printed',
      'Bricks in Kiln',
      'Reclaimed New',
      'Reclaimed Air',
      'Deployed',
      'Cracked',
      'Total Air Dried',
      'Actual Count',
      'Total Fired',
      'Overall',
      'Remarks',
      'Deficit',
    ]);
    // Row 2: Mistyped 2025 year inside 2026 tab + date-coerced deficit
    ws.addRow([
      new Date('2025-02-19T00:00:00Z'),
      0,
      0,
      0,
      0,
      0,
      0,
      200,
      null,
      150,
      350,
      'WORK SUSPENDED DUE TO HEAVY RAIN',
      new Date('2026-02-03T00:00:00Z'),
    ]);
    // Row 3: Broken #VALUE! summary row
    ws.addRow(['WEEKLY TOTAL', null, null, null, null, null, null, null, null, null, null, null, '#VALUE!']);
    // Row 4: Simultaneous China + Reyes dual-kiln firing day
    ws.addRow([
      new Date('2026-05-13T00:00:00Z'),
      18,
      193,
      0,
      0,
      0,
      14,
      null,
      null,
      null,
      null,
      'China kiln: 9 with cracks, 4 Accidental Damage, good 151; Reyes Kiln: 1 with crack , 28 good',
      -2,
    ]);

    const buf = await wb.xlsx.writeBuffer();
    const parsed = await parseAcrpfWorkbookBuffer(buf);

    expect(parsed.brickLogs).toHaveLength(2);
    expect(parsed.brickLogs[0].logDate).toBe('2026-02-19');
    expect(parsed.brickLogs[0].dailyDeficit).toBe(-16);
    expect(parsed.brickLogs[0].downtimeTag).toBe('HEAVY_RAIN_WEATHER');
    expect(parsed.repairs.some((r) => r.category === 'YEAR_TYPO_FIXED')).toBe(true);
    expect(parsed.repairs.some((r) => r.category === 'DATE_COERCED_DEFICIT_FIXED')).toBe(true);
    expect(parsed.repairs.some((r) => r.category === 'FORMULA_VALUE_ERROR_FIXED')).toBe(true);

    // Dual-kiln split produces both China and Reyes firing runs
    expect(parsed.kilnRuns).toHaveLength(2);
    expect(parsed.kilnRuns[0].kilnType).toBe('CHINA_LARGE');
    expect(parsed.kilnRuns[0].goodBricks).toBe(151);
    expect(parsed.kilnRuns[1].kilnType).toBe('REYES_SMALL');
    expect(parsed.kilnRuns[1].goodBricks).toBe(28);
  });
});
