import type { FacilityDowntimeTag, Prisma, PrismaClient } from '@prisma/client';
import { ACRPF_KG_PER_STANDARD_BRICK } from '@/lib/rule-engine/defaults';

export const DOWNTIME_TAG_LABELS: Record<FacilityDowntimeTag, string> = {
  NONE: 'Normal Operation',
  BROWNOUT: 'Power Outage / Brownout',
  HEAVY_RAIN_WEATHER: 'Heavy Rain / Weather Suspension',
  PIN_EXTRUDER_ISSUE: '3D Printer Pin / Extruder Issue',
  MOTOR_COUPLING_DAMAGE: 'EXTR Motor Coupling Damage',
  INSUFFICIENT_BASE_BOARDS: 'Insufficient Ply / Base Boards',
  CLAY_HAULING_DELAY: 'Clay Hauling / Vehicle Delay',
  CLAY_TOO_WET: 'Clay Still Wet / Drying Delay',
  UNEVEN_DRYING_FLOOR: 'Uneven Drying Floor',
  RAIN_WASHED_GREENWARE: 'Greenware Washed by Rain',
  MINI_BRICKS_PRIORITY: 'Mini Display Bricks Priority',
  HOLIDAY: 'Public / University Holiday',
  WFH_SCHEDULE: 'Work-From-Home (WFH) Setup',
};

export const EFFICIENCY_MIN_KG_PER_BRICK = 7.0;
export const EFFICIENCY_MAX_KG_PER_BRICK = 9.5;

export function normalizeUtcDate(input: string | Date): Date {
  if (input instanceof Date) {
    return new Date(Date.UTC(input.getUTCFullYear(), input.getUTCMonth(), input.getUTCDate()));
  }
  const iso = input.trim().slice(0, 10);
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) {
    throw new Error(`Invalid date string: ${input}`);
  }
  return new Date(Date.UTC(y, m - 1, d));
}

export function formatUtcDateIso(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function classifyDowntimeTags(remarks: string | null | undefined): {
  primary: FacilityDowntimeTag;
  secondary: FacilityDowntimeTag[];
} {
  const text = (remarks || '').toLowerCase();
  if (!text.trim()) return { primary: 'NONE', secondary: [] };

  const matches: FacilityDowntimeTag[] = [];
  if (text.includes('brown out') || text.includes('brownout') || /\bpower\b/.test(text)) {
    matches.push('BROWNOUT');
  }
  if (
    text.includes('heavy rain') ||
    text.includes('bad weather') ||
    text.includes('due to weather') ||
    /\bweather\b/.test(text)
  ) {
    matches.push('HEAVY_RAIN_WEATHER');
  }
  if (text.includes('washed by rain')) {
    matches.push('RAIN_WASHED_GREENWARE');
  }
  if (
    /\bmotor\b/.test(text) ||
    text.includes('coupling') ||
    /\b(extr|extruder)\b/.test(text)
  ) {
    matches.push('MOTOR_COUPLING_DAMAGE');
  }
  if (text.includes('pin problem') || text.includes('pin issue') || /\bpin\b/.test(text)) {
    matches.push('PIN_EXTRUDER_ISSUE');
  }
  if (
    text.includes('ply board') ||
    text.includes('plyboard') ||
    text.includes('base board') ||
    text.includes('baseboard')
  ) {
    matches.push('INSUFFICIENT_BASE_BOARDS');
  }
  if (
    text.includes('hauling') ||
    text.includes('vehicle') ||
    text.includes('no more supply') ||
    text.includes('taguibo to marfori')
  ) {
    matches.push('CLAY_HAULING_DELAY');
  }
  if (text.includes('clay still wet') || text.includes('still wet')) {
    matches.push('CLAY_TOO_WET');
  }
  if (text.includes('uneven floor')) {
    matches.push('UNEVEN_DRYING_FLOOR');
  }
  if (text.includes('mini brick')) {
    matches.push('MINI_BRICKS_PRIORITY');
  }
  if (
    /\bholiday\b/.test(text) ||
    text.includes('foundation day') ||
    text.includes('chinese new year') ||
    text.includes('ninoy aquino')
  ) {
    matches.push('HOLIDAY');
  }
  if (/\bwfh\b/.test(text) || text.includes('work from home') || text.includes('work-from-home')) {
    matches.push('WFH_SCHEDULE');
  }

  if (matches.length === 0) return { primary: 'NONE', secondary: [] };
  return { primary: matches[0], secondary: matches.slice(1) };
}

export interface BrickLedgerInputRow {
  logDate: Date;
  newlyPrinted: number;
  miniBricksPrinted?: number;
  loadedToKiln: number;
  reclaimedNewlyPrinted: number;
  reclaimedAirDried: number;
  preFilledSikaAvailable?: number;
  deployedOrDelivered: number;
  crackedOrDamaged: number;
  dailyTarget: number;
  openingAirDried?: number;
  openingFired?: number;
  actualCountAirDried?: number | null;
  actualCountFired?: number | null;
}

export interface ComputedBrickLedgerRow extends BrickLedgerInputRow {
  openingAirDried: number;
  totalAirDried: number;
  openingFired: number;
  totalFiredUsable: number;
  overallTotal: number;
  dailyDeficit: number;
}

export function computeBrickLedgerSeries<T extends BrickLedgerInputRow>(
  rows: T[],
  initialOpeningAirDried = 209,
  initialOpeningFired = 193
): (T & ComputedBrickLedgerRow)[] {
  const sorted = [...rows].sort((a, b) => a.logDate.getTime() - b.logDate.getTime());
  let prevAirDried = initialOpeningAirDried;
  let prevFired = initialOpeningFired;

  return sorted.map((row, idx) => {
    const openingAirDried =
      idx === 0 && typeof row.openingAirDried === 'number' && row.openingAirDried > 0
        ? row.openingAirDried
        : prevAirDried;
    const openingFired =
      idx === 0 && typeof row.openingFired === 'number' && row.openingFired > 0
        ? row.openingFired
        : prevFired;

    const computedAirDried = Math.max(
      0,
      openingAirDried +
        row.newlyPrinted -
        row.loadedToKiln -
        row.reclaimedNewlyPrinted -
        row.reclaimedAirDried
    );
    const computedFired = Math.max(
      0,
      openingFired + row.loadedToKiln - row.deployedOrDelivered - row.crackedOrDamaged
    );

    const totalAirDried =
      row.actualCountAirDried != null ? Math.max(0, row.actualCountAirDried) : computedAirDried;
    const totalFiredUsable =
      row.actualCountFired != null ? Math.max(0, row.actualCountFired) : computedFired;

    const overallTotal = totalAirDried + totalFiredUsable;
    const dailyDeficit = row.newlyPrinted - row.dailyTarget;

    prevAirDried = totalAirDried;
    prevFired = totalFiredUsable;

    return {
      ...row,
      openingAirDried,
      totalAirDried,
      openingFired,
      totalFiredUsable,
      overallTotal,
      dailyDeficit,
    };
  });
}

export interface ClayLedgerInputRow {
  logDate: Date;
  soakedClayKg: number;
  soakedReclaimedKg: number;
  preparedRtpKg: number;
  reclaimedRtpKg: number;
  usedRtpKgOverride?: number | null;
  initialSoakedCarryKg?: number;
  initialRemainingRtpCarryKg?: number;
}

export interface ComputedClayLedgerRow extends ClayLedgerInputRow {
  totalSoakedMixtureKg: number;
  totalAvailableRtpKg: number;
  usedRtpKg: number;
  remainingRtpKg: number;
  kgPerBrickEfficiency: number | null;
  efficiencyAlert: boolean;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function computeClayLedgerSeries<T extends ClayLedgerInputRow>(
  rows: T[],
  printedByDateIso: Map<string, number>,
  initialSoakedCarryKg = 80,
  initialRemainingRtpCarryKg = 0
): (T & ComputedClayLedgerRow)[] {
  const sorted = [...rows].sort((a, b) => a.logDate.getTime() - b.logDate.getTime());
  let prevSoaked = initialSoakedCarryKg;
  let prevRemainingRtp = initialRemainingRtpCarryKg;

  return sorted.map((row, idx) => {
    const startSoaked =
      idx === 0 && typeof row.initialSoakedCarryKg === 'number'
        ? row.initialSoakedCarryKg
        : prevSoaked;
    const startRtp =
      idx === 0 && typeof row.initialRemainingRtpCarryKg === 'number'
        ? row.initialRemainingRtpCarryKg
        : prevRemainingRtp;

    const totalSoakedMixtureKg = round2(
      Math.max(0, startSoaked + row.soakedClayKg + row.soakedReclaimedKg - row.preparedRtpKg)
    );
    const totalAvailableRtpKg = round2(
      Math.max(0, startRtp + row.preparedRtpKg + row.reclaimedRtpKg)
    );

    const dateIso = formatUtcDateIso(row.logDate);
    const printed = printedByDateIso.get(dateIso) ?? 0;
    const autoUsedKg = round2(printed * ACRPF_KG_PER_STANDARD_BRICK);
    const usedRtpKg = round2(
      row.usedRtpKgOverride != null ? Math.max(0, row.usedRtpKgOverride) : autoUsedKg
    );
    const remainingRtpKg = round2(Math.max(0, totalAvailableRtpKg - usedRtpKg));

    const kgPerBrickEfficiency =
      printed > 0 && usedRtpKg > 0 ? round2(usedRtpKg / printed) : null;
    const efficiencyAlert =
      kgPerBrickEfficiency != null &&
      (kgPerBrickEfficiency < EFFICIENCY_MIN_KG_PER_BRICK ||
        kgPerBrickEfficiency > EFFICIENCY_MAX_KG_PER_BRICK);

    prevSoaked = totalSoakedMixtureKg;
    prevRemainingRtp = remainingRtpKg;

    return {
      ...row,
      totalSoakedMixtureKg,
      totalAvailableRtpKg,
      usedRtpKg,
      remainingRtpKg,
      kgPerBrickEfficiency,
      efficiencyAlert,
    };
  });
}

type DbClient = PrismaClient | Prisma.TransactionClient;

/**
 * Recomputes all stored DailyBrickLog and DailyClayMixLog running totals atomically
 * inside a transaction with O(1) Map change detection.
 */
export async function recalculateFacilityLedgers(db: DbClient): Promise<{
  brickCount: number;
  clayCount: number;
  latestAirDried: number;
  latestFired: number;
  latestRemainingRtpKg: number;
}> {
  const run = async (tx: Prisma.TransactionClient) => {
    const brickRows = await tx.dailyBrickLog.findMany({
      orderBy: { logDate: 'asc' },
    });
    const brickById = new Map(brickRows.map((r) => [r.id, r]));

    const computedBricks = computeBrickLedgerSeries(
      brickRows,
      brickRows[0]?.openingAirDried ?? 209,
      brickRows[0]?.openingFired ?? 193
    );

    const printedByDateIso = new Map<string, number>();

    for (const row of computedBricks) {
      printedByDateIso.set(formatUtcDateIso(row.logDate), row.newlyPrinted);
      const orig = brickById.get(row.id);
      if (
        !orig ||
        orig.openingAirDried !== row.openingAirDried ||
        orig.totalAirDried !== row.totalAirDried ||
        orig.openingFired !== row.openingFired ||
        orig.totalFiredUsable !== row.totalFiredUsable ||
        orig.overallTotal !== row.overallTotal ||
        orig.dailyDeficit !== row.dailyDeficit
      ) {
        await tx.dailyBrickLog.update({
          where: { id: row.id },
          data: {
            openingAirDried: row.openingAirDried,
            totalAirDried: row.totalAirDried,
            openingFired: row.openingFired,
            totalFiredUsable: row.totalFiredUsable,
            overallTotal: row.overallTotal,
            dailyDeficit: row.dailyDeficit,
          },
        });
      }
    }

    const clayRows = await tx.dailyClayMixLog.findMany({
      orderBy: { logDate: 'asc' },
    });
    const clayById = new Map(clayRows.map((r) => [r.id, r]));
    const computedClay = computeClayLedgerSeries(clayRows, printedByDateIso, 80, 0);

    for (const row of computedClay) {
      const orig = clayById.get(row.id);
      if (
        !orig ||
        orig.totalSoakedMixtureKg !== row.totalSoakedMixtureKg ||
        orig.totalAvailableRtpKg !== row.totalAvailableRtpKg ||
        orig.usedRtpKg !== row.usedRtpKg ||
        orig.remainingRtpKg !== row.remainingRtpKg ||
        orig.kgPerBrickEfficiency !== row.kgPerBrickEfficiency
      ) {
        await tx.dailyClayMixLog.update({
          where: { id: row.id },
          data: {
            totalSoakedMixtureKg: row.totalSoakedMixtureKg,
            totalAvailableRtpKg: row.totalAvailableRtpKg,
            usedRtpKg: row.usedRtpKg,
            remainingRtpKg: row.remainingRtpKg,
            kgPerBrickEfficiency: row.kgPerBrickEfficiency,
          },
        });
      }
    }

    const latestBrick = computedBricks[computedBricks.length - 1];
    const latestClay = computedClay[computedClay.length - 1];

    return {
      brickCount: computedBricks.length,
      clayCount: computedClay.length,
      latestAirDried: latestBrick?.totalAirDried ?? 0,
      latestFired: latestBrick?.totalFiredUsable ?? 0,
      latestRemainingRtpKg: latestClay?.remainingRtpKg ?? 0,
    };
  };

  if ('$transaction' in db) {
    return db.$transaction(run, { timeout: 20_000 });
  }
  return run(db);
}
