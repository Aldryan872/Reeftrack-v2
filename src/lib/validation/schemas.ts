import { z } from 'zod';
import { isValidIsoDateString } from '@/lib/batch-state';

const isoDateString = z
  .string()
  .refine(isValidIsoDateString, 'Enter a valid date in YYYY-MM-DD format.');

const optionalNullableIsoDateString = z
  .union([isoDateString, z.literal(''), z.null()])
  .optional();

export const userRoleSchema = z.enum([
  'FACULTY_RESEARCHER',
  'STUDENT_TECHNICIAN',
  'BFAR_LGU_OFFICIAL',
]);

export const ruleProfileKeySchema = z.enum(['STABILIZED_CLAY', 'TERRACOTTA_KILN']);

export const batchStatusSchema = z.enum([
  'DRAFT_PENDING_REVIEW',
  'REVISION_REQUIRED',
  'CURING',
  'QC_INSPECTION',
  'QC_FAILED',
  'VALIDATED_READY',
  'PARTIALLY_DEPLOYED',
  'FULLY_DEPLOYED',
  'ARCHIVED',
]);

export const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  selectedRole: userRoleSchema.optional(),
  rememberMe: z.boolean().optional().default(true),
});

export const registerRequestSchema = z.object({
  fullName: z.string().min(2, 'Full name is required').max(120),
  email: z.string().email('Enter a valid institutional email'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  role: userRoleSchema,
  organization: z.string().min(2).max(160).default('DOrSU ACRPF'),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(6, 'Current password is required'),
  newPassword: z
    .string()
    .min(8, 'New password must be at least 8 characters')
    .max(128),
});

export const forgotPasswordSchema = z.object({
  email: z.string().email('Enter your registered ReefTrack email'),
  note: z.string().max(400).optional(),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(32, 'Invalid or malformed reset token'),
  newPassword: z
    .string()
    .min(8, 'New password must be at least 8 characters')
    .max(128),
});

export const provisionUserSchema = z.object({
  fullName: z.string().min(2).max(120),
  email: z.string().email(),
  password: z.string().min(8),
  role: userRoleSchema,
  organization: z.string().min(2).max(160).default('DOrSU ACRPF'),
});

export const userStatusUpdateSchema = z.object({
  accountStatus: z.enum(['ACTIVE', 'PENDING_APPROVAL', 'SUSPENDED']),
});

export const evaluateMixtureRequestSchema = z.object({
  profileKey: ruleProfileKeySchema,
  inputs: z.record(z.string(), z.coerce.number().finite()),
});

export const createBatchSchema = z.object({
  title: z.string().min(3, 'Batch title is required').max(160),
  profileKey: ruleProfileKeySchema.default('TERRACOTTA_KILN'),
  totalUnits: z.coerce.number().int().min(1).max(2000).default(29),
  kilnType: z.enum(['REYES_SMALL', 'CHINA_LARGE']).optional().nullable(),
  sikaReadyUnits: z.coerce.number().int().min(0).max(2000).optional().default(0),
  inputs: z.record(z.string(), z.coerce.number().finite()),
  notes: z.string().max(2000).optional().default(''),
});

export const editBatchSchema = z.object({
  title: z.string().min(3).max(160).optional(),
  totalUnits: z.coerce.number().int().min(1).max(2000).optional(),
  notes: z.string().max(2000).optional(),
  archive: z.boolean().optional(),
});

export const approveDraftSchema = z.object({
  decision: z.enum(['APPROVE', 'REQUEST_REVISION']),
  note: z.string().max(1000).optional().default(''),
});

export const curingLogSchema = z.object({
  stage: z.enum([
    'MIXING',
    'MOLDING_PRINTING',
    'WET_CURING',
    'AMBIENT_DRYING',
    'KILN_FIRING',
    'COOLING_COMPLETE',
  ]),
  dayNumber: z.coerce.number().int().min(0).max(180),
  moistureOrTempNotes: z.string().min(2).max(1000),
  markReadyForQc: z.boolean().optional().default(false),
});

export const qcInspectionSchema = z.object({
  result: z.enum(['PASSED', 'FAILED']),
  surfaceIntegrity: z.string().min(2).max(200),
  structuralNotes: z.string().min(3).max(2000),
});

export const validateQcSchema = z.object({
  decision: z.enum(['APPROVE', 'REJECT']).default('APPROVE'),
  validationNote: z.string().max(1000).optional(),
});

export const reviseMixtureSchema = z.object({
  inputs: z.record(z.string(), z.coerce.number().finite()),
  reasonForRevision: z.string().min(5, 'Provide a reason for revising the mixture').max(1000),
});

export const qrScanEventSchema = z.object({
  source: z.enum(['CAMERA', 'MANUAL', 'DIRECT_URL']).default('DIRECT_URL'),
});

export const createDeploymentSchema = z.object({
  batchId: z.string().min(1),
  siteName: z.string().min(2).max(160),
  municipality: z.string().min(2).max(120).default('City of Mati'),
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  gpsAccuracyMeters: z.coerce.number().min(0).max(5000).optional(),
  waterDepthMeters: z.coerce.number().min(0).max(200).optional(),
  unitsDeployed: z.coerce.number().int().min(1).max(2000),
  reefUnitCodeRange: z.string().max(120).optional(),
  deploymentDate: isoDateString,
  notes: z.string().max(2000).optional(),
});

export const createMonitoringSchema = z.object({
  deploymentId: z.string().min(1),
  monitoringDate: isoDateString,
  structuralCondition: z.enum(['INTACT', 'MINOR_CRACKING', 'DISPLACED', 'DAMAGED']),
  reefHealthStatus: z.enum(['EXCELLENT', 'GOOD', 'FAIR', 'DEGRADED']),
  coralRecruitCount: z.coerce.number().int().min(0).max(100000).default(0),
  avgCoralGrowthCm: z.coerce.number().min(0).max(500).default(0),
  biocolonizationPercent: z.coerce.number().min(0).max(100).default(0),
  fishAbundanceNotes: z.string().max(1000).optional(),
  waterTempC: z.coerce.number().min(10).max(45).optional(),
  visibilityMeters: z.coerce.number().min(0).max(100).optional(),
  fieldNotes: z.string().min(3).max(2500),
});

export const createAuditSchema = z.object({
  batchId: z.string().optional(),
  deploymentId: z.string().optional(),
  attestationStatus: z.enum(['COMPLIANT_VERIFIED', 'FLAGGED_FOR_REVIEW']),
  remarks: z.string().min(4, 'Audit remarks are required').max(2000),
});

export const susEvaluationSchema = z.object({
  answers: z
    .array(z.coerce.number().int().min(1).max(5))
    .length(10, 'All 10 SUS statements must be answered (1–5).'),
  qualitativeNotes: z.string().max(1500).optional(),
});

export const updateRuleProfileSchema = z
  .object({
    name: z.string().min(3).max(160).optional(),
    description: z.string().min(5).max(1000).optional(),
    drySumMinOptimal: z.coerce.number().min(50).max(100),
    drySumMaxOptimal: z.coerce.number().min(50).max(105),
    drySumMinAcceptable: z.coerce.number().min(40).max(100),
    drySumMaxAcceptable: z.coerce.number().min(50).max(110),
    validatedByEngineerName: z.string().max(140).optional().nullable(),
    engineerPrcLicenseNo: z.string().max(80).optional().nullable(),
    engineerValidatedAt: optionalNullableIsoDateString,
    engineeringBasisNotes: z.string().max(1500).optional().nullable(),
    parameters: z
      .array(
        z.object({
          key: z.string().min(1),
          label: z.string().min(1),
          shortLabel: z.string().min(1),
          unit: z.string().min(1),
          minOptimal: z.coerce.number().finite(),
          maxOptimal: z.coerce.number().finite(),
          minAcceptable: z.coerce.number().finite(),
          maxAcceptable: z.coerce.number().finite(),
          step: z.coerce.number().positive(),
          sliderMin: z.coerce.number().finite(),
          sliderMax: z.coerce.number().finite(),
          weight: z.coerce.number().min(1).max(100),
          includeInDrySum: z.boolean(),
          optimalNote: z.string(),
          lowTip: z.string(),
          highTip: z.string(),
        })
      )
      .min(1)
      .max(20),
  })
  .superRefine((data, ctx) => {
    if (
      !(
        data.drySumMinAcceptable <= data.drySumMinOptimal &&
        data.drySumMinOptimal <= data.drySumMaxOptimal &&
        data.drySumMaxOptimal <= data.drySumMaxAcceptable
      )
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          'Formulation dry-sum thresholds must satisfy minAcceptable <= minOptimal <= maxOptimal <= maxAcceptable.',
      });
    }
    for (const p of data.parameters) {
      if (
        !(
          p.minAcceptable <= p.minOptimal &&
          p.minOptimal <= p.maxOptimal &&
          p.maxOptimal <= p.maxAcceptable
        )
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Parameter "${p.shortLabel}" bounds must satisfy minAcceptable <= minOptimal <= maxOptimal <= maxAcceptable.`,
        });
      }
      if (p.sliderMin >= p.sliderMax) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Parameter "${p.shortLabel}" sliderMin must be strictly less than sliderMax.`,
        });
      }
    }
  });

export const kilnTypeSchema = z.enum(['REYES_SMALL', 'CHINA_LARGE']);

export const brickDispatchTypeSchema = z.enum([
  'PUJADA_DEPLOYMENT',
  'EXTERNAL_SHIPMENT',
  'EXHIBIT_DISPLAY',
  'POROSITY_TESTING',
  'SAMPLED_DESTROYED',
  'UNRETURNED_OTHER',
]);

export const facilityDowntimeTagSchema = z.enum([
  'NONE',
  'BROWNOUT',
  'HEAVY_RAIN_WEATHER',
  'PIN_EXTRUDER_ISSUE',
  'MOTOR_COUPLING_DAMAGE',
  'INSUFFICIENT_BASE_BOARDS',
  'CLAY_HAULING_DELAY',
  'CLAY_TOO_WET',
  'UNEVEN_DRYING_FLOOR',
  'RAIN_WASHED_GREENWARE',
  'MINI_BRICKS_PRIORITY',
  'HOLIDAY',
  'WFH_SCHEDULE',
]);

export const upsertBrickLogSchema = z.object({
  logDate: isoDateString,
  newlyPrinted: z.coerce.number().int().min(0).max(500).default(0),
  miniBricksPrinted: z.coerce.number().int().min(0).max(2000).default(0),
  loadedToKiln: z.coerce.number().int().min(0).max(1000).default(0),
  reclaimedNewlyPrinted: z.coerce.number().int().min(0).max(500).default(0),
  reclaimedAirDried: z.coerce.number().int().min(0).max(500).default(0),
  preFilledSikaAvailable: z.coerce.number().int().min(0).max(2000).default(0),
  deployedOrDelivered: z.coerce.number().int().min(0).max(2000).default(0),
  crackedOrDamaged: z.coerce.number().int().min(0).max(1000).default(0),
  dailyTarget: z.coerce.number().int().min(1).max(100).default(20),
  actualCountAirDried: z.coerce.number().int().min(0).max(10000).optional().nullable(),
  actualCountFired: z.coerce.number().int().min(0).max(10000).optional().nullable(),
  downtimeTag: facilityDowntimeTagSchema.default('NONE'),
  secondaryTags: z.array(facilityDowntimeTagSchema).max(15).optional().default([]),
  remarks: z.string().max(1500).optional().nullable(),
});

export const upsertClayLogSchema = z.object({
  logDate: isoDateString,
  availableTaguiboBags: z.coerce.number().min(0).max(5000).optional().nullable(),
  availableCalapaganKg: z.coerce.number().min(0).max(50000).optional().nullable(),
  availableFineSandKg: z.coerce.number().min(0).max(50000).optional().nullable(),
  soakedClayKg: z.coerce.number().min(0).max(5000).default(0),
  soakedReclaimedKg: z.coerce.number().min(0).max(2000).default(0),
  preparedRtpKg: z.coerce.number().min(0).max(5000).default(0),
  reclaimedRtpKg: z.coerce.number().min(0).max(2000).default(0),
  usedRtpKgOverride: z.coerce.number().min(0).max(5000).optional().nullable(),
  targetSoakedKg: z.coerce.number().min(0).max(2000).default(200),
  targetPreparedKg: z.coerce.number().min(0).max(2000).default(200),
  downtimeTag: facilityDowntimeTagSchema.default('NONE'),
  remarks: z.string().max(1500).optional().nullable(),
});

export const createKilnRunSchema = z
  .object({
    firingDate: isoDateString,
    kilnType: kilnTypeSchema,
    bricksLoaded: z.coerce.number().int().min(1).max(500),
    goodBricks: z.coerce.number().int().min(0).max(500).optional(),
    hairlineCracks: z.coerce.number().int().min(0).max(500).default(0),
    majorCracks: z.coerce.number().int().min(0).max(500).default(0),
    overBurntCount: z.coerce.number().int().min(0).max(500).default(0),
    accidentalDamage: z.coerce.number().int().min(0).max(500).default(0),
    peakTempC: z.coerce.number().min(700).max(1300).default(1040),
    firingHours: z.coerce.number().min(2).max(48).default(13),
    sikaPreFilledCount: z.coerce.number().int().min(0).max(500).default(0),
    firingCurveNotes: z.string().max(1500).optional().nullable(),
    autoCreateQrBatch: z.boolean().optional().default(true),
    existingBatchId: z.string().optional().nullable(),
  })
  .superRefine((data, ctx) => {
    const defects =
      data.hairlineCracks + data.majorCracks + data.overBurntCount + data.accidentalDamage;
    if (defects > data.bricksLoaded) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Sum of kiln defects cannot exceed bricks loaded into the kiln.',
      });
    }
    if (data.goodBricks !== undefined && data.goodBricks > data.bricksLoaded) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Usable good bricks cannot exceed bricks loaded.',
      });
    }
    if (data.sikaPreFilledCount > data.bricksLoaded) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Sika pre-filled brick count cannot exceed bricks loaded.',
      });
    }
  });

export const updateKilnRunSchema = z.object({
  goodBricks: z.coerce.number().int().min(0).max(500).optional(),
  hairlineCracks: z.coerce.number().int().min(0).max(500).optional(),
  majorCracks: z.coerce.number().int().min(0).max(500).optional(),
  overBurntCount: z.coerce.number().int().min(0).max(500).optional(),
  accidentalDamage: z.coerce.number().int().min(0).max(500).optional(),
  peakTempC: z.coerce.number().min(700).max(1300).optional(),
  firingHours: z.coerce.number().min(2).max(48).optional(),
  sikaPreFilledCount: z.coerce.number().int().min(0).max(500).optional(),
  firingCurveNotes: z.string().max(1500).optional().nullable(),
});

export const createDispatchSchema = z.object({
  dispatchDate: isoDateString,
  dispatchType: brickDispatchTypeSchema,
  destinationName: z.string().min(2).max(200),
  recipientName: z.string().max(140).optional().nullable(),
  quantityOut: z.coerce.number().int().min(1).max(2000),
  sikaPreFilledUsed: z.coerce.number().int().min(0).max(2000).default(0),
  remarks: z.string().max(1500).optional().nullable(),
  batchId: z.string().optional().nullable(),
  deploymentId: z.string().optional().nullable(),
  latitude: z.coerce.number().min(-90).max(90).optional().nullable(),
  longitude: z.coerce.number().min(-180).max(180).optional().nullable(),
  waterDepthMeters: z.coerce.number().min(0).max(200).optional().nullable(),
});

export const updateDispatchSchema = z.object({
  quantityReturned: z.coerce.number().int().min(0).max(2000).optional(),
  damagedOnReturn: z.coerce.number().int().min(0).max(2000).optional(),
  retainedByRecipient: z.coerce.number().int().min(0).max(2000).optional(),
  returnDate: optionalNullableIsoDateString,
  remarks: z.string().max(1500).optional().nullable(),
});

export const createPhysicalAuditSchema = z.object({
  auditDate: isoDateString,
  airDriedCount: z.coerce.number().int().min(0).max(20000),
  goodWithoutSika: z.coerce.number().int().min(0).max(20000).default(0),
  goodWithSika: z.coerce.number().int().min(0).max(20000).default(0),
  crackedCount: z.coerce.number().int().min(0).max(20000).default(0),
  porosityTestingCount: z.coerce.number().int().min(0).max(20000).default(0),
  displayCount: z.coerce.number().int().min(0).max(20000).default(0),
  testedDestroyedCount: z.coerce.number().int().min(0).max(20000).default(0),
  unreturnedCount: z.coerce.number().int().min(0).max(20000).default(0),
  oldModelCount: z.coerce.number().int().min(0).max(20000).default(0),
  appliedAsBaseline: z.boolean().optional().default(false),
  notes: z.string().max(1500).optional().nullable(),
});

export const updateRosterSlotSchema = z.object({
  slotId: z.string().min(1),
  assignedNames: z.string().min(1).max(160),
  backupNames: z.string().max(160).optional().nullable(),
  isWfh: z.boolean().optional(),
  targetText: z.string().min(1).max(200).optional(),
  remarks: z.string().max(300).optional().nullable(),
});

export const activateRosterTemplateSchema = z.object({
  templateType: z.enum(['FIVE_DAY_16', 'FOUR_DAY_WFH_20']),
});
