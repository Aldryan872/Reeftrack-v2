import { DEFAULT_RULE_PROFILES } from './defaults';
import type {
  EvaluationStatus,
  MixtureEvaluationResult,
  MixtureInputs,
  ParameterEvaluation,
  RuleParameterSpec,
  RuleProfileDefinition,
  RuleProfileKey,
  SuitabilityTier,
} from './types';

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function evaluateSingleParameter(
  spec: RuleParameterSpec,
  rawValue: number | undefined
): ParameterEvaluation {
  const value = typeof rawValue === 'number' && Number.isFinite(rawValue) ? rawValue : 0;

  let status: EvaluationStatus = 'PASS';
  let ratio = 1;
  let recommendation = spec.optimalNote;

  if (value >= spec.minOptimal && value <= spec.maxOptimal) {
    status = 'PASS';
    ratio = 1;
    recommendation = spec.optimalNote;
  } else if (value >= spec.minAcceptable && value <= spec.maxAcceptable) {
    status = 'WARN';
    if (value < spec.minOptimal) {
      const span = Math.max(spec.minOptimal - spec.minAcceptable, 0.001);
      const closeness = (value - spec.minAcceptable) / span; // 0..1
      ratio = 0.62 + closeness * 0.28; // 62%..90%
      const delta = round2(spec.minOptimal - value);
      recommendation = `${spec.lowTip} (Increase by at least ${delta}${spec.unit === '%' ? '%' : ` ${spec.unit}`}.)`;
    } else {
      const span = Math.max(spec.maxAcceptable - spec.maxOptimal, 0.001);
      const closeness = (spec.maxAcceptable - value) / span; // 0..1
      ratio = 0.62 + closeness * 0.28;
      const delta = round2(value - spec.maxOptimal);
      recommendation = `${spec.highTip} (Reduce by at least ${delta}${spec.unit === '%' ? '%' : ` ${spec.unit}`}.)`;
    }
  } else {
    status = 'FAIL';
    if (value < spec.minAcceptable) {
      const gap = spec.minAcceptable - value;
      const referenceSpan = Math.max(spec.maxOptimal - spec.minOptimal, 1);
      ratio = Math.max(0, 0.35 - (gap / referenceSpan) * 0.35);
      const delta = round2(spec.minOptimal - value);
      recommendation = `Critical: ${spec.lowTip} (Short by ${delta}${spec.unit === '%' ? '%' : ` ${spec.unit}`}.)`;
    } else {
      const gap = value - spec.maxAcceptable;
      const referenceSpan = Math.max(spec.maxOptimal - spec.minOptimal, 1);
      ratio = Math.max(0, 0.35 - (gap / referenceSpan) * 0.35);
      const delta = round2(value - spec.maxOptimal);
      recommendation = `Critical: ${spec.highTip} (Exceeds optimal by ${delta}${spec.unit === '%' ? '%' : ` ${spec.unit}`}.)`;
    }
  }

  return {
    key: spec.key,
    label: spec.label,
    shortLabel: spec.shortLabel,
    value,
    unit: spec.unit,
    status,
    earnedPoints: round2(spec.weight * ratio),
    maxPoints: spec.weight,
    optimalRange: [spec.minOptimal, spec.maxOptimal],
    acceptableRange: [spec.minAcceptable, spec.maxAcceptable],
    recommendation,
  };
}

export function evaluateMixture(
  inputs: MixtureInputs,
  profileOrKey: RuleProfileKey | RuleProfileDefinition = 'TERRACOTTA_KILN'
): MixtureEvaluationResult {
  const profile: RuleProfileDefinition =
    typeof profileOrKey === 'string'
      ? DEFAULT_RULE_PROFILES[profileOrKey]
      : profileOrKey;

  const parameters = profile.parameters.map((spec) =>
    evaluateSingleParameter(spec, inputs[spec.key])
  );

  const totalWeight = profile.parameters.reduce((acc, p) => acc + p.weight, 0) || 100;
  const rawEarned = parameters.reduce((acc, p) => acc + p.earnedPoints, 0);
  let normalizedScore = (rawEarned / totalWeight) * 100;

  const dryMixSum = round2(
    profile.parameters
      .filter((p) => p.includeInDrySum)
      .reduce((acc, p) => acc + (Number.isFinite(inputs[p.key]) ? inputs[p.key] : 0), 0)
  );

  let dryMixStatus: EvaluationStatus = 'PASS';
  let dryMixNote = `Formulation balance at ${dryMixSum}% is within the optimal ${profile.drySumMinOptimal}–${profile.drySumMaxOptimal}% window.`;
  let dryMixPenalty = 0;

  if (dryMixSum > profile.drySumMaxAcceptable) {
    dryMixStatus = 'FAIL';
    dryMixPenalty = 18;
    dryMixNote = `Total ingredient share (${dryMixSum}%) exceeds ${profile.drySumMaxAcceptable}%. Rebalance component percentages before batching.`;
  } else if (dryMixSum < profile.drySumMinAcceptable) {
    dryMixStatus = 'FAIL';
    dryMixPenalty = 14;
    dryMixNote = `Total ingredient share (${dryMixSum}%) is below ${profile.drySumMinAcceptable}%, leaving excessive water/void allowance.`;
  } else if (dryMixSum < profile.drySumMinOptimal || dryMixSum > profile.drySumMaxOptimal) {
    dryMixStatus = 'WARN';
    dryMixPenalty = 5;
    dryMixNote = `Total ingredient share (${dryMixSum}%) is acceptable but slightly outside the ideal ${profile.drySumMinOptimal}–${profile.drySumMaxOptimal}% balance.`;
  }

  normalizedScore = Math.max(0, Math.min(100, Math.round(normalizedScore - dryMixPenalty)));

  const hasFail =
    dryMixStatus === 'FAIL' || parameters.some((p) => p.status === 'FAIL');

  let suitability: SuitabilityTier;
  if (hasFail || normalizedScore < 70) {
    suitability = 'NEEDS_REVISION';
  } else if (normalizedScore >= 85) {
    suitability = 'OPTIMAL';
  } else {
    suitability = 'ACCEPTABLE';
  }

  const summaryRecommendations: string[] = [];
  if (dryMixStatus !== 'PASS') {
    summaryRecommendations.push(dryMixNote);
  }
  for (const param of parameters) {
    if (param.status !== 'PASS') {
      summaryRecommendations.push(`${param.label}: ${param.recommendation}`);
    }
  }
  if (summaryRecommendations.length === 0) {
    summaryRecommendations.push(
      `All ${profile.shortLabel} parameters are within civil-engineered optimal thresholds. Ready for batch production & QR labeling.`
    );
  }

  return {
    profileKey: profile.key,
    profileName: profile.name,
    totalScore: normalizedScore,
    suitability,
    dryMixSum,
    dryMixStatus,
    dryMixNote,
    parameters,
    summaryRecommendations,
  };
}

export function formatMixSummary(
  inputs: MixtureInputs,
  profileKey: RuleProfileKey
): string {
  if (profileKey === 'TERRACOTTA_KILN') {
    if ('taguiboClayPct' in inputs) {
      return `${inputs.taguiboClayPct ?? 67}% Taguibo / ${inputs.calapaganClayPct ?? 3.9}% Calapagan / ${inputs.fineSandPct ?? 3.9}% Sand / ${inputs.waterPct ?? 25.2}% Water · ${inputs.kilnPeakTempC ?? 1040}°C (${inputs.firingDurationHours ?? 13}h)`;
    }
    return `${inputs.terracottaClayPct ?? 0}% Terracotta / ${inputs.hydrationPct ?? 0}% Water / ${inputs.kilnPeakTempC ?? 0}°C Kiln (${inputs.dryingDurationDays ?? 0}d dry)`;
  }
  return `${inputs.clayBasePct ?? 0}% Clay / ${inputs.portlandCementPct ?? 0}% Cement / ${inputs.volcanicAshPozzolanPct ?? 0}% Pozzolan / ${inputs.coconutFiberPct ?? 0}% Fiber (${inputs.curingDurationDays ?? 0}d)`;
}
