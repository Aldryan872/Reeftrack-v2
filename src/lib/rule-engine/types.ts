export type RuleProfileKey = 'STABILIZED_CLAY' | 'TERRACOTTA_KILN';

export type EvaluationStatus = 'PASS' | 'WARN' | 'FAIL';

export type SuitabilityTier = 'OPTIMAL' | 'ACCEPTABLE' | 'NEEDS_REVISION';

export interface RuleParameterSpec {
  key: string;
  label: string;
  shortLabel: string;
  unit: string;
  minOptimal: number;
  maxOptimal: number;
  minAcceptable: number;
  maxAcceptable: number;
  step: number;
  sliderMin: number;
  sliderMax: number;
  weight: number;
  includeInDrySum: boolean;
  optimalNote: string;
  lowTip: string;
  highTip: string;
}

export interface RuleProfileDefinition {
  key: RuleProfileKey;
  name: string;
  shortLabel: string;
  description: string;
  drySumLabel: string;
  drySumMinOptimal: number;
  drySumMaxOptimal: number;
  drySumMinAcceptable: number;
  drySumMaxAcceptable: number;
  parameters: RuleParameterSpec[];
}

export type MixtureInputs = Record<string, number>;

export interface ParameterEvaluation {
  key: string;
  label: string;
  shortLabel: string;
  value: number;
  unit: string;
  status: EvaluationStatus;
  earnedPoints: number;
  maxPoints: number;
  optimalRange: [number, number];
  acceptableRange: [number, number];
  recommendation: string;
}

export interface MixtureEvaluationResult {
  profileKey: RuleProfileKey;
  profileName: string;
  totalScore: number;
  suitability: SuitabilityTier;
  dryMixSum: number;
  dryMixStatus: EvaluationStatus;
  dryMixNote: string;
  parameters: ParameterEvaluation[];
  summaryRecommendations: string[];
}
