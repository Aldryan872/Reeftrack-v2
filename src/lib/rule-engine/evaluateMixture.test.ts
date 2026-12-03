import { describe, expect, it } from 'vitest';
import { DEFAULT_RULE_PROFILES } from './defaults';
import { evaluateMixture } from './evaluateMixture';

describe('Rule-Based Clay Mixture Optimization Engine', () => {
  it('scores the capstone paper sample batch RT-2026-001 (61/18/9/6 + 24d curing) as OPTIMAL', () => {
    const result = evaluateMixture(
      {
        clayBasePct: 61,
        portlandCementPct: 18,
        volcanicAshPozzolanPct: 9,
        coconutFiberPct: 6,
        curingDurationDays: 24,
      },
      'STABILIZED_CLAY'
    );

    expect(result.totalScore).toBe(100);
    expect(result.suitability).toBe('OPTIMAL');
    expect(result.dryMixSum).toBe(94);
    expect(result.dryMixStatus).toBe('PASS');
    expect(result.parameters.every((p) => p.status === 'PASS')).toBe(true);
  });

  it('flags borderline acceptable parameters as WARN and classifies ACCEPTABLE when score is 70-84', () => {
    const result = evaluateMixture(
      {
        clayBasePct: 52,
        portlandCementPct: 24,
        volcanicAshPozzolanPct: 7,
        coconutFiberPct: 8,
        curingDurationDays: 16,
      },
      'STABILIZED_CLAY'
    );

    expect(result.dryMixSum).toBe(91);
    expect(result.suitability).toBe('ACCEPTABLE');
    expect(result.totalScore).toBeGreaterThanOrEqual(70);
    expect(result.totalScore).toBeLessThan(85);
    expect(result.parameters.some((p) => p.status === 'WARN')).toBe(true);
    expect(result.summaryRecommendations.length).toBeGreaterThan(0);
  });

  it('rejects excessive Portland cement & short curing as NEEDS_REVISION with clear tips', () => {
    const result = evaluateMixture(
      {
        clayBasePct: 50,
        portlandCementPct: 30,
        volcanicAshPozzolanPct: 4,
        coconutFiberPct: 6,
        curingDurationDays: 10,
      },
      'STABILIZED_CLAY'
    );

    expect(result.suitability).toBe('NEEDS_REVISION');
    expect(result.parameters.find((p) => p.key === 'portlandCementPct')?.status).toBe('FAIL');
    expect(result.parameters.find((p) => p.key === 'curingDurationDays')?.status).toBe('FAIL');
    expect(
      result.summaryRecommendations.some((tip) => tip.toLowerCase().includes('cement'))
    ).toBe(true);
  });

  it('penalizes dry ingredient sums exceeding 100%', () => {
    const result = evaluateMixture(
      {
        clayBasePct: 65,
        portlandCementPct: 22,
        volcanicAshPozzolanPct: 12,
        coconutFiberPct: 7,
        curingDurationDays: 24,
      },
      'STABILIZED_CLAY'
    );

    expect(result.dryMixSum).toBe(106);
    expect(result.dryMixStatus).toBe('FAIL');
    expect(result.suitability).toBe('NEEDS_REVISION');
    expect(result.totalScore).toBeLessThan(85);
  });

  it('evaluates DOrSU ACRPF primary Taguibo-Calapagan-Sand RTP profile (67/3.9/3.9/25.2 @ 1040°C / 13h) as OPTIMAL', () => {
    const optimal = evaluateMixture({
      taguiboClayPct: 67.0,
      calapaganClayPct: 3.9,
      fineSandPct: 3.9,
      waterPct: 25.2,
      kilnPeakTempC: 1040,
      firingDurationHours: 13,
    });
    expect(optimal.profileKey).toBe('TERRACOTTA_KILN');
    expect(optimal.totalScore).toBe(100);
    expect(optimal.suitability).toBe('OPTIMAL');
    expect(optimal.dryMixSum).toBe(100);
    expect(optimal.dryMixStatus).toBe('PASS');

    const overBurnt = evaluateMixture(
      {
        taguiboClayPct: 67.0,
        calapaganClayPct: 3.9,
        fineSandPct: 3.9,
        waterPct: 25.2,
        kilnPeakTempC: 1140,
        firingDurationHours: 13,
      },
      'TERRACOTTA_KILN'
    );
    expect(overBurnt.suitability).toBe('NEEDS_REVISION');
    expect(overBurnt.parameters.find((p) => p.key === 'kilnPeakTempC')?.status).toBe('FAIL');

    const tooWet = evaluateMixture(
      {
        taguiboClayPct: 65.0,
        calapaganClayPct: 3.9,
        fineSandPct: 3.9,
        waterPct: 31.0,
        kilnPeakTempC: 1040,
        firingDurationHours: 13,
      },
      'TERRACOTTA_KILN'
    );
    expect(tooWet.suitability).toBe('NEEDS_REVISION');
    expect(tooWet.parameters.find((p) => p.key === 'waterPct')?.status).toBe('FAIL');
  });

  it('supports custom Faculty-calibrated rule thresholds', () => {
    const customProfile = structuredClone(DEFAULT_RULE_PROFILES.STABILIZED_CLAY);
    const curingSpec = customProfile.parameters.find((p) => p.key === 'curingDurationDays')!;
    curingSpec.minOptimal = 28;
    curingSpec.maxOptimal = 35;
    curingSpec.minAcceptable = 25;

    const result = evaluateMixture(
      {
        clayBasePct: 61,
        portlandCementPct: 18,
        volcanicAshPozzolanPct: 9,
        coconutFiberPct: 6,
        curingDurationDays: 21,
      },
      customProfile
    );

    expect(result.parameters.find((p) => p.key === 'curingDurationDays')?.status).toBe('FAIL');
    expect(result.suitability).toBe('NEEDS_REVISION');
  });
});
