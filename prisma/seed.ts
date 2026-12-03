import { PrismaClient, Prisma } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { DEFAULT_MIXTURE_INPUTS, DEFAULT_RULE_PROFILES } from '../src/lib/rule-engine/defaults';
import { evaluateMixture, formatMixSummary } from '../src/lib/rule-engine/evaluateMixture';
import type { MixtureInputs, RuleProfileKey } from '../src/lib/rule-engine/types';
import { normalizeUtcDate } from '../src/lib/acrpf/ledgerMath';
import { REAL_ACRPF_JOURNAL_DATA } from './acrpf-journal-data';

const prisma = new PrismaClient();
const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

async function main() {
  console.log('🌊 Seeding ReefTrack V2 (DOrSU ACRPF — Pujada Bay, Davao Oriental)...');

  const demoPasswordHash = await bcrypt.hash('ReefTrack2026!', 10);

  // 1. Seed Users (3 active roles + 1 pending registration request)
  const faculty = await prisma.user.upsert({
    where: { email: 'faculty@dorsu.edu.ph' },
    update: { accountStatus: 'ACTIVE' },
    create: {
      fullName: 'Dr. Elena M. Santillan',
      email: 'faculty@dorsu.edu.ph',
      passwordHash: demoPasswordHash,
      role: 'FACULTY_RESEARCHER',
      accountStatus: 'ACTIVE',
      organization: 'DOrSU RIC-XI / Artificial Clay Reefs Production Facility',
      preferencesJson: { darkMode: false, qrLabelFormat: 'thermal-4x2' },
    },
  });

  const technician = await prisma.user.upsert({
    where: { email: 'technician@dorsu.edu.ph' },
    update: { accountStatus: 'ACTIVE' },
    create: {
      fullName: 'Aldryan Venth T. Caballero',
      email: 'technician@dorsu.edu.ph',
      passwordHash: demoPasswordHash,
      role: 'STUDENT_TECHNICIAN',
      accountStatus: 'ACTIVE',
      organization: 'DOrSU ACRPF Student Production Team',
      createdById: faculty.id,
      preferencesJson: { darkMode: false },
    },
  });

  const bfar = await prisma.user.upsert({
    where: { email: 'bfar@davaooriental.gov.ph' },
    update: { accountStatus: 'ACTIVE' },
    create: {
      fullName: 'Engr. John Mark R. Paja',
      email: 'bfar@davaooriental.gov.ph',
      passwordHash: demoPasswordHash,
      role: 'BFAR_LGU_OFFICIAL',
      accountStatus: 'ACTIVE',
      organization: 'BFAR XI / Mati City Coastal Resource Management Office',
      createdById: faculty.id,
      preferencesJson: { darkMode: false },
    },
  });

  await prisma.user.upsert({
    where: { email: 'pending.tech@dorsu.edu.ph' },
    update: {},
    create: {
      fullName: 'Sophie A. Bohol',
      email: 'pending.tech@dorsu.edu.ph',
      passwordHash: demoPasswordHash,
      role: 'STUDENT_TECHNICIAN',
      accountStatus: 'PENDING_APPROVAL',
      organization: 'DOrSU FCET — BSIT Field Intern',
      preferencesJson: { darkMode: false },
    },
  });

  // 2. Seed Dual Rule Profiles (ACRPF Terracotta RTP as Primary Default; Stabilized Clay as Capstone Reference)
  const stabilizedProfile = await prisma.mixtureRuleProfile.upsert({
    where: { key: 'STABILIZED_CLAY' },
    update: {
      name: DEFAULT_RULE_PROFILES.STABILIZED_CLAY.name,
      shortLabel: DEFAULT_RULE_PROFILES.STABILIZED_CLAY.shortLabel,
      description: DEFAULT_RULE_PROFILES.STABILIZED_CLAY.description,
      isDefault: false,
      rulesJson: DEFAULT_RULE_PROFILES.STABILIZED_CLAY as unknown as Prisma.InputJsonValue,
      validatedByEngineerName: 'Engr. Nico D. Dajao, CE',
      engineerPrcLicenseNo: 'PRC-CE-0148291',
      engineerValidatedAt: new Date('2026-08-12T08:00:00Z'),
      engineeringBasisNotes:
        'Archived capstone reference profile validated for marine compressive stability, sulfate resistance via volcanic ash pozzolan, and post-cure surface pH <= 8.5.',
    },
    create: {
      key: 'STABILIZED_CLAY',
      name: DEFAULT_RULE_PROFILES.STABILIZED_CLAY.name,
      shortLabel: DEFAULT_RULE_PROFILES.STABILIZED_CLAY.shortLabel,
      description: DEFAULT_RULE_PROFILES.STABILIZED_CLAY.description,
      isDefault: false,
      version: 1,
      rulesJson: DEFAULT_RULE_PROFILES.STABILIZED_CLAY as unknown as Prisma.InputJsonValue,
      validatedByEngineerName: 'Engr. Nico D. Dajao, CE',
      engineerPrcLicenseNo: 'PRC-CE-0148291',
      engineerValidatedAt: new Date('2026-08-12T08:00:00Z'),
      engineeringBasisNotes:
        'Archived capstone reference profile validated for marine compressive stability, sulfate resistance via volcanic ash pozzolan, and post-cure surface pH <= 8.5.',
      updatedById: faculty.id,
    },
  });

  const terracottaProfile = await prisma.mixtureRuleProfile.upsert({
    where: { key: 'TERRACOTTA_KILN' },
    update: {
      name: DEFAULT_RULE_PROFILES.TERRACOTTA_KILN.name,
      shortLabel: DEFAULT_RULE_PROFILES.TERRACOTTA_KILN.shortLabel,
      description: DEFAULT_RULE_PROFILES.TERRACOTTA_KILN.description,
      isDefault: true,
      rulesJson: DEFAULT_RULE_PROFILES.TERRACOTTA_KILN as unknown as Prisma.InputJsonValue,
      validatedByEngineerName: 'Engr. Nico D. Dajao, CE',
      engineerPrcLicenseNo: 'PRC-CE-0148291',
      engineerValidatedAt: new Date('2026-08-14T08:00:00Z'),
      engineeringBasisNotes:
        'Primary DOrSU ACRPF production standard: 67.0% Taguibo Clay / 3.9% Calapagan Clay / 3.9% Fine Sand / 25.2% Water (~8.0 kg/brick RTP), sintered to 1,040 °C over 13 hours in Reyes or China kilns.',
    },
    create: {
      key: 'TERRACOTTA_KILN',
      name: DEFAULT_RULE_PROFILES.TERRACOTTA_KILN.name,
      shortLabel: DEFAULT_RULE_PROFILES.TERRACOTTA_KILN.shortLabel,
      description: DEFAULT_RULE_PROFILES.TERRACOTTA_KILN.description,
      isDefault: true,
      version: 1,
      rulesJson: DEFAULT_RULE_PROFILES.TERRACOTTA_KILN as unknown as Prisma.InputJsonValue,
      validatedByEngineerName: 'Engr. Nico D. Dajao, CE',
      engineerPrcLicenseNo: 'PRC-CE-0148291',
      engineerValidatedAt: new Date('2026-08-14T08:00:00Z'),
      engineeringBasisNotes:
        'Primary DOrSU ACRPF production standard: 67.0% Taguibo Clay / 3.9% Calapagan Clay / 3.9% Fine Sand / 25.2% Water (~8.0 kg/brick RTP), sintered to 1,040 °C over 13 hours in Reyes or China kilns.',
      updatedById: faculty.id,
    },
  });

  // 3. Seed Realistic Davao Oriental Batches (idempotent via batchCode)
  const existingCount = await prisma.batch.count();
  if (existingCount === 0) {
    const createSeedBatch = async (opts: {
      batchCode: string;
      title: string;
      profileKey: RuleProfileKey;
      status:
        | 'DRAFT_PENDING_REVIEW'
        | 'REVISION_REQUIRED'
        | 'CURING'
        | 'QC_INSPECTION'
        | 'QC_FAILED'
        | 'VALIDATED_READY'
        | 'PARTIALLY_DEPLOYED'
        | 'FULLY_DEPLOYED'
        | 'ARCHIVED';
      totalUnits: number;
      deployedUnits: number;
      inputs: MixtureInputs;
      previousFailedInputs?: { inputs: MixtureInputs; reason: string };
      createdById: string;
      validated: boolean;
      notes: string;
      daysAgo: number;
    }) => {
      const profileRecord =
        opts.profileKey === 'TERRACOTTA_KILN' ? terracottaProfile : stabilizedProfile;
      const evalResult = evaluateMixture(opts.inputs, opts.profileKey);
      const createdAt = new Date(Date.now() - opts.daysAgo * 86400_000);
      const activeRev = opts.previousFailedInputs ? 2 : 1;

      const batch = await prisma.batch.create({
        data: {
          batchCode: opts.batchCode,
          title: opts.title,
          profileId: profileRecord.id,
          profileKey: opts.profileKey,
          status: opts.status,
          totalUnits: opts.totalUnits,
          deployedUnits: opts.deployedUnits,
          activeRevisionNumber: activeRev,
          latestMixScore: evalResult.totalScore,
          latestSuitability: evalResult.suitability,
          mixSummaryText: formatMixSummary(opts.inputs, opts.profileKey),
          qrPayloadUrl: `${APP_URL}/scan/${opts.batchCode}`,
          notes: opts.notes,
          createdById: opts.createdById,
          validatedById: opts.validated ? faculty.id : null,
          validatedAt: opts.validated ? new Date(createdAt.getTime() + 86400_000) : null,
          createdAt,
        },
      });

      if (opts.previousFailedInputs) {
        const failedEval = evaluateMixture(opts.previousFailedInputs.inputs, opts.profileKey);
        await prisma.mixtureRevision.create({
          data: {
            batchId: batch.id,
            revisionNumber: 1,
            inputsJson: opts.previousFailedInputs.inputs as Prisma.InputJsonValue,
            evaluationJson: failedEval as unknown as Prisma.InputJsonValue,
            score: failedEval.totalScore,
            suitability: failedEval.suitability,
            ruleProfileVersion: 1,
            createdById: technician.id,
            createdAt,
          },
        });
        await prisma.qualityInspection.create({
          data: {
            batchId: batch.id,
            revisionNumber: 1,
            result: 'FAILED',
            surfaceIntegrity: 'Hairline shrinkage cracks along dome ridge',
            structuralNotes:
              'Excess Portland cement (28%) and shortened 12-day cure caused alkaline efflorescence and micro-cracking. Returned for mix reformulation.',
            validationStatus: 'VALIDATED',
            inspectedById: technician.id,
            validatedById: faculty.id,
            validatedAt: new Date(createdAt.getTime() + 12 * 86400_000),
            inspectedAt: new Date(createdAt.getTime() + 12 * 86400_000),
          },
        });
      }

      await prisma.mixtureRevision.create({
        data: {
          batchId: batch.id,
          revisionNumber: activeRev,
          inputsJson: opts.inputs as Prisma.InputJsonValue,
          evaluationJson: evalResult as unknown as Prisma.InputJsonValue,
          score: evalResult.totalScore,
          suitability: evalResult.suitability,
          ruleProfileVersion: 1,
          reasonForRevision: opts.previousFailedInputs?.reason ?? null,
          createdById: opts.createdById,
          createdAt: opts.previousFailedInputs
            ? new Date(createdAt.getTime() + 14 * 86400_000)
            : createdAt,
        },
      });

      return batch;
    };

    // Batch 1 — Flagship Pujada Bay Manguihay (matches Fig. 27 sample 61/18/9/6!)
    const b1 = await createSeedBatch({
      batchCode: 'RT-2026-001',
      title: 'Pujada Bay Manguihay — Core Restoration Cluster A',
      profileKey: 'STABILIZED_CLAY',
      status: 'FULLY_DEPLOYED',
      totalUnits: 14,
      deployedUnits: 14,
      inputs: {
        clayBasePct: 61,
        portlandCementPct: 18,
        volcanicAshPozzolanPct: 9,
        coconutFiberPct: 6,
        curingDurationDays: 24,
      },
      createdById: faculty.id,
      validated: true,
      notes: 'Baseline DOrSU ACRPF stabilized clay dome modules deployed inside Pujada Bay Protected Landscape and Seascape.',
      daysAgo: 120,
    });

    // Batch 2 — Brgy. Bobon (matches Fig. 27 sample 58/21/8/5!)
    const b2 = await createSeedBatch({
      batchCode: 'RT-2026-002',
      title: 'Brgy. Bobon Sanctuary — Modular Reef Wall B',
      profileKey: 'STABILIZED_CLAY',
      status: 'FULLY_DEPLOYED',
      totalUnits: 18,
      deployedUnits: 18,
      inputs: {
        clayBasePct: 58,
        portlandCementPct: 21,
        volcanicAshPozzolanPct: 8,
        coconutFiberPct: 5,
        curingDurationDays: 26,
      },
      createdById: technician.id,
      validated: true,
      notes: 'High-strength wave-buffer reef domes placed along the Bobon sandy-rubble transition zone.',
      daysAgo: 95,
    });

    // Batch 3 — Partially Deployed across Tamisan & Dahican
    const b3 = await createSeedBatch({
      batchCode: 'RT-2026-003',
      title: 'Tamisan–Dahican Corridor — Multi-Site Expansion',
      profileKey: 'STABILIZED_CLAY',
      status: 'PARTIALLY_DEPLOYED',
      totalUnits: 30,
      deployedUnits: 20,
      inputs: {
        clayBasePct: 60,
        portlandCementPct: 17,
        volcanicAshPozzolanPct: 11,
        coconutFiberPct: 6,
        curingDurationDays: 28,
      },
      createdById: faculty.id,
      validated: true,
      notes: '20 units deployed across Brgy. Tamisan (12) and Dahican Buffer (8); 10 cured units staged at DOrSU ACRPF yard.',
      daysAgo: 62,
    });

    // Batch 4 — Real DOrSU ACRPF Taguibo–Calapagan 3D-Printed Terracotta Kiln Profile
    const b4 = await createSeedBatch({
      batchCode: 'RT-2026-004',
      title: 'DOrSU 3D Terracotta Brick Series — Manguihay Extension',
      profileKey: 'TERRACOTTA_KILN',
      status: 'FULLY_DEPLOYED',
      totalUnits: 29,
      deployedUnits: 29,
      inputs: { ...DEFAULT_MIXTURE_INPUTS.TERRACOTTA_KILN },
      createdById: faculty.id,
      validated: true,
      notes: 'Interlocking 3D-extruded Taguibo–Calapagan terracotta bricks fired in Reyes Kiln (1,040 °C / 13 hrs) to preserve porous coral-settlement channels.',
      daysAgo: 50,
    });

    // Batch 5 — Demonstrates QC Fail -> Mixture Revision Loop -> Validated Ready!
    const b5 = await createSeedBatch({
      batchCode: 'RT-2026-005',
      title: 'Mayo Bay Pilot — Revised Pozzolan Mix',
      profileKey: 'STABILIZED_CLAY',
      status: 'VALIDATED_READY',
      totalUnits: 16,
      deployedUnits: 0,
      inputs: {
        clayBasePct: 62,
        portlandCementPct: 16,
        volcanicAshPozzolanPct: 11,
        coconutFiberPct: 5.5,
        curingDurationDays: 25,
      },
      previousFailedInputs: {
        inputs: {
          clayBasePct: 52,
          portlandCementPct: 28,
          volcanicAshPozzolanPct: 4,
          coconutFiberPct: 5,
          curingDurationDays: 12,
        },
        reason:
          'Rev 1 failed QC due to surface alkalinity & shrinkage cracking. Rebalanced cement down to 16%, increased pozzolan to 11%, and extended wet curing to 25 days.',
      },
      createdById: technician.id,
      validated: true,
      notes: 'Validated after Revision 2 passed structural compression and pH wash checks. Ready for Mayo Bay GPS deployment.',
      daysAgo: 35,
    });

    // Batch 6 — Actively Curing
    const b6 = await createSeedBatch({
      batchCode: 'RT-2026-006',
      title: 'Guang-guang Coastal Nursery — Wet Curing Batch',
      profileKey: 'STABILIZED_CLAY',
      status: 'CURING',
      totalUnits: 22,
      deployedUnits: 0,
      inputs: {
        clayBasePct: 59,
        portlandCementPct: 19,
        volcanicAshPozzolanPct: 10,
        coconutFiberPct: 6,
        curingDurationDays: 24,
      },
      createdById: technician.id,
      validated: true,
      notes: 'Currently on Day 15 of covered moisture-curing at ACRPF Bay 2.',
      daysAgo: 15,
    });

    // Batch 7 — Awaiting QC Inspection
    await createSeedBatch({
      batchCode: 'RT-2026-007',
      title: 'Governor Generoso Outreach — Terracotta Batch',
      profileKey: 'TERRACOTTA_KILN',
      status: 'QC_INSPECTION',
      totalUnits: 29,
      deployedUnits: 0,
      inputs: {
        taguiboClayPct: 67.0,
        calapaganClayPct: 3.9,
        fineSandPct: 3.9,
        waterPct: 25.2,
        kilnPeakTempC: 1020,
        firingDurationHours: 13,
      },
      createdById: faculty.id,
      validated: true,
      notes: 'Kiln cool-down complete; awaiting structural tap-test and micro-porosity QC sign-off.',
      daysAgo: 10,
    });

    // Batch 8 — Technician Draft Pending Faculty Approval
    await createSeedBatch({
      batchCode: 'RT-2026-008',
      title: 'San Isidro MPA — Student Trial Formulation',
      profileKey: 'STABILIZED_CLAY',
      status: 'DRAFT_PENDING_REVIEW',
      totalUnits: 12,
      deployedUnits: 0,
      inputs: {
        clayBasePct: 54,
        portlandCementPct: 23,
        volcanicAshPozzolanPct: 7,
        coconutFiberPct: 6,
        curingDurationDays: 21,
      },
      createdById: technician.id,
      validated: false,
      notes: 'Submitted by Student Technician for Faculty approval before mixing bay allocation.',
      daysAgo: 2,
    });

    // Curing & QC records for deployed / active batches
    await prisma.curingLog.createMany({
      data: [
        {
          batchId: b1.id,
          stage: 'WET_CURING',
          dayNumber: 14,
          moistureOrTempNotes: 'Ambient shade 28 °C, daily freshwater misting; zero surface cracks.',
          recordedById: technician.id,
          recordedAt: new Date(Date.now() - 106 * 86400_000),
        },
        {
          batchId: b1.id,
          stage: 'COOLING_COMPLETE',
          dayNumber: 24,
          moistureOrTempNotes: '24-day cure complete, seawater rinse pH measured 8.3 (marine safe).',
          recordedById: faculty.id,
          recordedAt: new Date(Date.now() - 96 * 86400_000),
        },
        {
          batchId: b4.id,
          stage: 'AMBIENT_DRYING',
          dayNumber: 7,
          moistureOrTempNotes: 'Bone-dry greenware verified on moisture gauge; zero warping on interlocking lugs.',
          recordedById: technician.id,
          recordedAt: new Date(Date.now() - 43 * 86400_000),
        },
        {
          batchId: b4.id,
          stage: 'KILN_FIRING',
          dayNumber: 8,
          moistureOrTempNotes: 'Controlled ramp through 573 °C quartz inversion; peak hold 1,040 °C for 8 hrs.',
          recordedById: faculty.id,
          recordedAt: new Date(Date.now() - 42 * 86400_000),
        },
        {
          batchId: b6.id,
          stage: 'WET_CURING',
          dayNumber: 15,
          moistureOrTempNotes: 'Burlap wrap moistened twice daily; fiber distribution uniform on edges.',
          recordedById: technician.id,
          recordedAt: new Date(Date.now() - 1 * 86400_000),
        },
      ],
    });

    await prisma.qualityInspection.createMany({
      data: [
        {
          batchId: b1.id,
          revisionNumber: 1,
          result: 'PASSED',
          surfaceIntegrity: 'Porous matte texture, zero spalling',
          structuralNotes: 'Passed drop-weight & edge integrity checks; approved for Pujada Bay Manguihay.',
          validationStatus: 'VALIDATED',
          inspectedById: technician.id,
          validatedById: faculty.id,
          validatedAt: new Date(Date.now() - 94 * 86400_000),
          inspectedAt: new Date(Date.now() - 95 * 86400_000),
        },
        {
          batchId: b2.id,
          revisionNumber: 1,
          result: 'PASSED',
          surfaceIntegrity: 'Solid uniform cure',
          structuralNotes: 'Compressive consistency strong; cleared for Brgy. Bobon installation.',
          validationStatus: 'VALIDATED',
          inspectedById: technician.id,
          validatedById: faculty.id,
          validatedAt: new Date(Date.now() - 70 * 86400_000),
          inspectedAt: new Date(Date.now() - 70 * 86400_000),
        },
        {
          batchId: b3.id,
          revisionNumber: 1,
          result: 'PASSED',
          surfaceIntegrity: 'Coarse bioreceptive micro-pores visible',
          structuralNotes: 'All 30 modules passed visual & load-bearing QA.',
          validationStatus: 'VALIDATED',
          inspectedById: faculty.id,
          validatedById: faculty.id,
          validatedAt: new Date(Date.now() - 35 * 86400_000),
          inspectedAt: new Date(Date.now() - 35 * 86400_000),
        },
        {
          batchId: b4.id,
          revisionNumber: 1,
          result: 'PASSED',
          surfaceIntegrity: 'Crisp acoustic ring, open terracotta porosity',
          structuralNotes: 'Zero kiln fissures; interlocking tabs fit within 1.5 mm tolerance.',
          validationStatus: 'VALIDATED',
          inspectedById: faculty.id,
          validatedById: faculty.id,
          validatedAt: new Date(Date.now() - 40 * 86400_000),
          inspectedAt: new Date(Date.now() - 40 * 86400_000),
        },
        {
          batchId: b5.id,
          revisionNumber: 2,
          result: 'PASSED',
          surfaceIntegrity: 'Clean cured matrix, no cracking',
          structuralNotes: 'Revision 2 eliminated shrinkage issues completely. Cleared for upcoming Mayo Bay deployment.',
          validationStatus: 'VALIDATED',
          inspectedById: technician.id,
          validatedById: faculty.id,
          validatedAt: new Date(Date.now() - 5 * 86400_000),
          inspectedAt: new Date(Date.now() - 6 * 86400_000),
        },
      ],
    });

    // 4. Seed GPS Deployments around Pujada Bay & Mati City, Davao Oriental
    const d1 = await prisma.deployment.create({
      data: {
        batchId: b1.id,
        siteName: 'Pujada Bay — Brgy. Manguihay Core MPA',
        municipality: 'City of Mati',
        latitude: 6.9124,
        longitude: 126.2248,
        gpsAccuracyMeters: 3.2,
        waterDepthMeters: 8.5,
        unitsDeployed: 14,
        reefUnitCodeRange: 'RT26-001-U01 to U14',
        deploymentDate: new Date(Date.now() - 90 * 86400_000),
        notes: 'Anchored in a crescent cluster on sandy-rubble slope facing incoming tidal flow.',
        recordedById: technician.id,
        validatedById: faculty.id,
      },
    });

    const d2 = await prisma.deployment.create({
      data: {
        batchId: b2.id,
        siteName: 'Pujada Bay — Brgy. Bobon Reef Shelf',
        municipality: 'City of Mati',
        latitude: 6.8782,
        longitude: 126.2564,
        gpsAccuracyMeters: 4.1,
        waterDepthMeters: 10.2,
        unitsDeployed: 18,
        reefUnitCodeRange: 'RT26-002-U01 to U18',
        deploymentDate: new Date(Date.now() - 66 * 86400_000),
        notes: 'Deployed with RIC-XI SCUBA team and local Bantay Dagat boat crew.',
        recordedById: technician.id,
        validatedById: faculty.id,
      },
    });

    const d3a = await prisma.deployment.create({
      data: {
        batchId: b3.id,
        siteName: 'Brgy. Tamisan Coastal Sanctuary',
        municipality: 'City of Mati',
        latitude: 6.8428,
        longitude: 126.2945,
        gpsAccuracyMeters: 3.8,
        waterDepthMeters: 7.4,
        unitsDeployed: 12,
        reefUnitCodeRange: 'RT26-003-U01 to U12',
        deploymentDate: new Date(Date.now() - 32 * 86400_000),
        notes: 'First partial batch allocation supporting juvenile reef fish shelter corridor.',
        recordedById: faculty.id,
        validatedById: faculty.id,
      },
    });

    const d3b = await prisma.deployment.create({
      data: {
        batchId: b3.id,
        siteName: 'Dahican Outer Patch Buffer',
        municipality: 'City of Mati',
        latitude: 6.9395,
        longitude: 126.2891,
        gpsAccuracyMeters: 4.5,
        waterDepthMeters: 11.0,
        unitsDeployed: 8,
        reefUnitCodeRange: 'RT26-003-U13 to U20',
        deploymentDate: new Date(Date.now() - 20 * 86400_000),
        notes: 'Second partial batch allocation; remaining 10 units held for next window.',
        recordedById: technician.id,
        validatedById: faculty.id,
      },
    });

    const d4 = await prisma.deployment.create({
      data: {
        batchId: b4.id,
        siteName: 'Pujada Bay — Manguihay 3D Terracotta Array',
        municipality: 'City of Mati',
        latitude: 6.9178,
        longitude: 126.2192,
        gpsAccuracyMeters: 2.6,
        waterDepthMeters: 9.0,
        unitsDeployed: 24,
        reefUnitCodeRange: 'RT26-004-T01 to T24',
        deploymentDate: new Date(Date.now() - 38 * 86400_000),
        notes: 'Interlocking 3D-printed terracotta matrix assembled on marine eco-concrete plinths.',
        recordedById: faculty.id,
        validatedById: faculty.id,
      },
    });

    // 5. Seed Multi-Visit Post-Deployment Ecological & Growth Monitoring Logs
    await prisma.monitoringLog.createMany({
      data: [
        {
          deploymentId: d1.id,
          monitoringDate: new Date(Date.now() - 60 * 86400_000),
          structuralCondition: 'INTACT',
          reefHealthStatus: 'GOOD',
          coralRecruitCount: 18,
          avgCoralGrowthCm: 1.4,
          biocolonizationPercent: 24,
          fishAbundanceNotes: 'Juvenile damselfish, wrasses, and grazing parrotfish observed around dome openings.',
          waterTempC: 28.4,
          visibilityMeters: 12.5,
          fieldNotes: '30-day transect: strong crustose coralline algae (CCA) film forming on coconut-fiber micro-pores.',
          validationStatus: 'VALIDATED',
          recordedById: technician.id,
          validatedById: faculty.id,
          validatedAt: new Date(Date.now() - 59 * 86400_000),
        },
        {
          deploymentId: d1.id,
          monitoringDate: new Date(Date.now() - 30 * 86400_000),
          structuralCondition: 'INTACT',
          reefHealthStatus: 'EXCELLENT',
          coralRecruitCount: 47,
          avgCoralGrowthCm: 3.1,
          biocolonizationPercent: 52,
          fishAbundanceNotes: 'Schooling fusiliers, butterflyfish, and snapper juveniles sheltering inside cavities.',
          waterTempC: 28.9,
          visibilityMeters: 14.0,
          fieldNotes: '60-day transect: rapid Pocillopora & Acropora recruit settlement; zero unit displacement after monsoon swell.',
          validationStatus: 'VALIDATED',
          recordedById: technician.id,
          validatedById: faculty.id,
          validatedAt: new Date(Date.now() - 29 * 86400_000),
        },
        {
          deploymentId: d1.id,
          monitoringDate: new Date(Date.now() - 6 * 86400_000),
          structuralCondition: 'INTACT',
          reefHealthStatus: 'EXCELLENT',
          coralRecruitCount: 84,
          avgCoralGrowthCm: 5.4,
          biocolonizationPercent: 74,
          fishAbundanceNotes: 'High functional diversity: grazers, invertivores, and juvenile groupers documented.',
          waterTempC: 28.6,
          visibilityMeters: 15.2,
          fieldNotes: '90-day transect: thriving benthic recruitment with healthy coral polyp extension across all 14 units.',
          validationStatus: 'VALIDATED',
          recordedById: faculty.id,
          validatedById: faculty.id,
          validatedAt: new Date(Date.now() - 6 * 86400_000),
        },
        {
          deploymentId: d2.id,
          monitoringDate: new Date(Date.now() - 28 * 86400_000),
          structuralCondition: 'INTACT',
          reefHealthStatus: 'GOOD',
          coralRecruitCount: 31,
          avgCoralGrowthCm: 2.3,
          biocolonizationPercent: 41,
          fishAbundanceNotes: 'Surge of cardinalfish and sergeant majors sheltering in leeward wall cavities.',
          waterTempC: 28.2,
          visibilityMeters: 11.5,
          fieldNotes: 'Bobon site units stable; moderate turf algae grazed down by resident herbivores.',
          validationStatus: 'VALIDATED',
          recordedById: technician.id,
          validatedById: faculty.id,
          validatedAt: new Date(Date.now() - 27 * 86400_000),
        },
        {
          deploymentId: d4.id,
          monitoringDate: new Date(Date.now() - 10 * 86400_000),
          structuralCondition: 'INTACT',
          reefHealthStatus: 'EXCELLENT',
          coralRecruitCount: 62,
          avgCoralGrowthCm: 2.9,
          biocolonizationPercent: 66,
          fishAbundanceNotes: 'Dense juvenile reef fish aggregation inside interlocking 3D terracotta micro-tunnels.',
          waterTempC: 28.5,
          visibilityMeters: 14.8,
          fieldNotes: 'Fired terracotta surfaces show accelerated CCA & coral planulae attachment within first month.',
          validationStatus: 'VALIDATED',
          recordedById: faculty.id,
          validatedById: faculty.id,
          validatedAt: new Date(Date.now() - 10 * 86400_000),
        },
        {
          deploymentId: d3a.id,
          monitoringDate: new Date(Date.now() - 4 * 86400_000),
          structuralCondition: 'MINOR_CRACKING',
          reefHealthStatus: 'FAIR',
          coralRecruitCount: 14,
          avgCoralGrowthCm: 1.1,
          biocolonizationPercent: 19,
          fishAbundanceNotes: 'Initial colonization by gobies and small wrasses.',
          waterTempC: 29.0,
          visibilityMeters: 9.5,
          fieldNotes: '1 edge module shows minor cosmetic chip from boat drop; structurally stable. Submitted for Faculty review.',
          validationStatus: 'PENDING_REVIEW',
          recordedById: technician.id,
        },
        {
          deploymentId: d3b.id,
          monitoringDate: new Date(Date.now() - 7 * 86400_000),
          structuralCondition: 'INTACT',
          reefHealthStatus: 'GOOD',
          coralRecruitCount: 19,
          avgCoralGrowthCm: 1.6,
          biocolonizationPercent: 28,
          fishAbundanceNotes: 'Consistent presence of rabbitfish and small jacks.',
          waterTempC: 28.7,
          visibilityMeters: 13.0,
          fieldNotes: 'All 8 units firmly seated on outer patch seabed.',
          validationStatus: 'VALIDATED',
          recordedById: technician.id,
          validatedById: faculty.id,
          validatedAt: new Date(Date.now() - 6 * 86400_000),
        },
      ],
    });

    // 6. Seed BFAR/LGU Compliance Attestations (Immutable Regulatory Audits)
    await prisma.regulatoryAudit.createMany({
      data: [
        {
          batchId: b1.id,
          deploymentId: d1.id,
          auditorId: bfar.id,
          attestationStatus: 'COMPLIANT_VERIFIED',
          remarks: 'Verified GPS placement inside designated Pujada Bay MPA restoration zone. Mix records, QC sign-off, and 90-day monitoring logs meet BFAR XI coastal standards.',
          createdAt: new Date(Date.now() - 5 * 86400_000),
        },
        {
          batchId: b4.id,
          deploymentId: d4.id,
          auditorId: bfar.id,
          attestationStatus: 'COMPLIANT_VERIFIED',
          remarks: 'Terracotta clay kiln documentation and non-toxic substrate compliance confirmed during PAMB quarterly inspection.',
          createdAt: new Date(Date.now() - 4 * 86400_000),
        },
        {
          batchId: b2.id,
          deploymentId: d2.id,
          auditorId: bfar.id,
          attestationStatus: 'COMPLIANT_VERIFIED',
          remarks: 'Brgy. Bobon coordinates and batch QR traceability verified on-site with Mati City ENRO representative.',
          createdAt: new Date(Date.now() - 12 * 86400_000),
        },
      ],
    });

    // 7. Seed Activity Logs & Login History
    await prisma.activityLog.createMany({
      data: [
        {
          userId: faculty.id,
          action: 'BATCH_VALIDATED',
          category: 'CATALOG',
          entityType: 'Batch',
          entityId: b1.id,
          summary: 'Validated batch RT-2026-001 (Score 100/100 OPTIMAL) and generated QR label.',
          ipAddress: '192.168.10.14',
          createdAt: new Date(Date.now() - 94 * 86400_000),
        },
        {
          userId: technician.id,
          action: 'MIXTURE_REVISED',
          category: 'CATALOG',
          entityType: 'Batch',
          entityId: b5.id,
          summary: 'Created Revision 2 for RT-2026-005 after Rev 1 QC failure (Score improved 54 → 100).',
          ipAddress: '192.168.10.42',
          createdAt: new Date(Date.now() - 21 * 86400_000),
        },
        {
          userId: bfar.id,
          action: 'REGULATORY_ATTESTATION',
          category: 'ARCHIVE',
          entityType: 'RegulatoryAudit',
          entityId: b1.id,
          summary: 'BFAR/LGU Official recorded COMPLIANT_VERIFIED audit stamp for RT-2026-001 (Manguihay).',
          ipAddress: '10.42.8.19',
          createdAt: new Date(Date.now() - 5 * 86400_000),
        },
        {
          userId: faculty.id,
          action: 'REPORT_EXPORTED',
          category: 'REPORTS',
          entityType: 'Report',
          summary: 'Exported Q3 Pujada Bay Artificial Reef Production & Monitoring Workbook (.xlsx).',
          ipAddress: '192.168.10.14',
          createdAt: new Date(Date.now() - 2 * 86400_000),
        },
      ],
    });

    await prisma.loginHistory.createMany({
      data: [
        {
          userId: faculty.id,
          emailAttempted: faculty.email,
          roleSnapshot: 'FACULTY_RESEARCHER',
          status: 'SUCCESS',
          ipAddress: '192.168.10.14',
          userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0',
          deviceLabel: 'Windows Desktop · Chrome',
          createdAt: new Date(Date.now() - 3600_000 * 5),
        },
        {
          userId: technician.id,
          emailAttempted: technician.email,
          roleSnapshot: 'STUDENT_TECHNICIAN',
          status: 'SUCCESS',
          ipAddress: '192.168.10.42',
          userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/131.0 Mobile',
          deviceLabel: 'Android Mobile · Field QR',
          createdAt: new Date(Date.now() - 3600_000 * 3),
        },
        {
          userId: bfar.id,
          emailAttempted: bfar.email,
          roleSnapshot: 'BFAR_LGU_OFFICIAL',
          status: 'SUCCESS',
          ipAddress: '10.42.8.19',
          userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Edge/131.0',
          deviceLabel: 'Windows Laptop · Edge',
          createdAt: new Date(Date.now() - 3600_000 * 2),
        },
        {
          emailAttempted: 'pending.tech@dorsu.edu.ph',
          roleSnapshot: 'STUDENT_TECHNICIAN',
          status: 'PENDING_BLOCKED',
          ipAddress: '192.168.10.88',
          userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0) Safari',
          deviceLabel: 'iPhone · Safari',
          createdAt: new Date(Date.now() - 3600_000),
        },
      ],
    });
  }

  // 8. Seed QR Scan Telemetry & Sample UAT SUS Responses (idempotent)
  const existingScans = await prisma.qrScanEvent.count();
  if (existingScans === 0) {
    const seededBatches = await prisma.batch.findMany({
      where: { batchCode: { in: ['RT-2026-001', 'RT-2026-002', 'RT-2026-004'] } },
      select: { id: true, batchCode: true },
    });
    const mapByCode = new Map(seededBatches.map((b) => [b.batchCode, b.id]));
    const b1Id = mapByCode.get('RT-2026-001');
    const b2Id = mapByCode.get('RT-2026-002');
    const b4Id = mapByCode.get('RT-2026-004');
    if (b1Id && b2Id && b4Id) {
      await prisma.qrScanEvent.createMany({
        data: [
          {
            batchId: b1Id,
            scannedById: technician.id,
            source: 'CAMERA',
            deviceLabel: 'Android Mobile · Field QR',
            ipAddress: '192.168.10.42',
            createdAt: new Date(Date.now() - 86400_000 * 3),
          },
          {
            batchId: b2Id,
            scannedById: technician.id,
            source: 'CAMERA',
            deviceLabel: 'Android Mobile · Field QR',
            ipAddress: '192.168.10.42',
            createdAt: new Date(Date.now() - 86400_000 * 2),
          },
          {
            batchId: b4Id,
            scannedById: bfar.id,
            source: 'DIRECT_URL',
            deviceLabel: 'Windows Laptop · Edge',
            ipAddress: '10.42.8.19',
            createdAt: new Date(Date.now() - 86400_000),
          },
          {
            batchId: b1Id,
            scannedById: faculty.id,
            source: 'MANUAL',
            deviceLabel: 'Windows Desktop · Chrome',
            ipAddress: '192.168.10.14',
            createdAt: new Date(Date.now() - 3600_000 * 6),
          },
        ],
      });
    }
  }

  const existingSus = await prisma.susEvaluationResponse.count();
  if (existingSus === 0) {
    await prisma.susEvaluationResponse.createMany({
      data: [
        {
          userId: faculty.id,
          roleSnapshot: 'FACULTY_RESEARCHER',
          answersJson: [5, 1, 5, 1, 5, 2, 5, 1, 5, 2],
          susScore: 92.5,
          qualitativeNotes:
            'Rule calibration and ingredient performance comparisons greatly accelerate batch review.',
          createdAt: new Date(Date.now() - 86400_000 * 2),
        },
        {
          userId: technician.id,
          roleSnapshot: 'STUDENT_TECHNICIAN',
          answersJson: [5, 2, 4, 2, 4, 2, 5, 1, 4, 2],
          susScore: 82.5,
          qualitativeNotes:
            'Mobile batch cards and QR label scanning are very intuitive on phones during curing checks.',
          createdAt: new Date(Date.now() - 86400_000),
        },
        {
          userId: bfar.id,
          roleSnapshot: 'BFAR_LGU_OFFICIAL',
          answersJson: [4, 2, 5, 1, 4, 2, 4, 2, 5, 2],
          susScore: 82.5,
          qualitativeNotes:
            'Pujada Bay MPA map overlay and immutable compliance stamps meet regulatory audit needs.',
          createdAt: new Date(Date.now() - 3600_000 * 8),
        },
      ],
    });
  }

  // 9. Seed Real DOrSU ACRPF Production Operations (Oct 2025 – Jun 2026 Journal)
  const existingBrickLogs = await prisma.dailyBrickLog.count();
  if (existingBrickLogs === 0) {
    console.log(
      `🧱 Seeding ${REAL_ACRPF_JOURNAL_DATA.brickLogs.length} real ACRPF Daily Brick logs (Oct 2025 – Jun 2026)...`
    );
    await prisma.dailyBrickLog.createMany({
      data: REAL_ACRPF_JOURNAL_DATA.brickLogs.map((b) => ({
        logDate: normalizeUtcDate(b.logDate),
        newlyPrinted: b.newlyPrinted,
        miniBricksPrinted: b.miniBricksPrinted,
        loadedToKiln: b.loadedToKiln,
        reclaimedNewlyPrinted: b.reclaimedNewlyPrinted,
        reclaimedAirDried: b.reclaimedAirDried,
        preFilledSikaAvailable: b.preFilledSikaAvailable,
        deployedOrDelivered: b.deployedOrDelivered,
        crackedOrDamaged: b.crackedOrDamaged,
        dailyTarget: b.dailyTarget,
        openingAirDried: b.openingAirDried,
        totalAirDried: b.totalAirDried,
        openingFired: b.openingFired,
        totalFiredUsable: b.totalFiredUsable,
        overallTotal: b.overallTotal,
        dailyDeficit: b.dailyDeficit,
        actualCountAirDried: b.actualCountAirDried,
        actualCountFired: b.actualCountFired,
        downtimeTag: b.downtimeTag,
        secondaryTagsJson: b.secondaryTags as Prisma.InputJsonValue,
        remarks: b.remarks,
        recordedById: technician.id,
      })),
    });
  }

  const existingClayLogs = await prisma.dailyClayMixLog.count();
  if (existingClayLogs === 0) {
    console.log(
      `🏺 Seeding ${REAL_ACRPF_JOURNAL_DATA.clayLogs.length} real ACRPF Clay & RTP Mass-Balance logs (Feb – Jun 2026)...`
    );
    await prisma.dailyClayMixLog.createMany({
      data: REAL_ACRPF_JOURNAL_DATA.clayLogs.map((c) => ({
        logDate: normalizeUtcDate(c.logDate),
        availableTaguiboBags: c.availableTaguiboBags,
        availableCalapaganKg: c.availableCalapaganKg,
        availableFineSandKg: c.availableFineSandKg,
        soakedClayKg: c.soakedClayKg,
        soakedReclaimedKg: c.soakedReclaimedKg,
        totalSoakedMixtureKg: c.totalSoakedMixtureKg,
        preparedRtpKg: c.preparedRtpKg,
        reclaimedRtpKg: c.reclaimedRtpKg,
        totalAvailableRtpKg: c.totalAvailableRtpKg,
        usedRtpKgOverride: c.usedRtpKgOverride,
        usedRtpKg: c.usedRtpKg,
        remainingRtpKg: c.remainingRtpKg,
        targetSoakedKg: c.targetSoakedKg,
        targetPreparedKg: c.targetPreparedKg,
        kgPerBrickEfficiency: c.kgPerBrickEfficiency,
        downtimeTag: c.downtimeTag,
        remarks: c.remarks,
        recordedById: technician.id,
      })),
    });
  }

  // Seed Real Reyes & China Kiln Firing Runs (linking flagship 2026 lots to QR-tracked Batches)
  const existingKilns = await prisma.kilnFiringRun.count();
  let mayChinaBatchId: string | null = null;
  if (existingKilns === 0) {
    console.log(
      `🔥 Seeding ${REAL_ACRPF_JOURNAL_DATA.kilnRuns.length} real Reyes & China Kiln Firing Runs...`
    );
    const rtpInputs = { ...DEFAULT_MIXTURE_INPUTS.TERRACOTTA_KILN };
    const rtpEval = evaluateMixture(rtpInputs, 'TERRACOTTA_KILN');
    const rtpSummary = formatMixSummary(rtpInputs, 'TERRACOTTA_KILN');

    for (const run of REAL_ACRPF_JOURNAL_DATA.kilnRuns) {
      let linkedBatchId: string | null = null;

      // Auto-link QR-tracked Batches for all China Kiln runs + latest 4 Reyes Kiln runs
      const shouldCreateQrBatch =
        run.kilnType === 'CHINA_LARGE' ||
        run.firingDate >= '2026-04-07';

      if (shouldCreateQrBatch) {
        const kilnLabel =
          run.kilnType === 'CHINA_LARGE' ? 'China Kiln (Large)' : 'Reyes Kiln (Small)';
        const isMay20China = run.firingCode === 'RT-CHINA-2026-004';
        const batch = await prisma.batch.upsert({
          where: { batchCode: run.firingCode },
          update: {},
          create: {
            batchCode: run.firingCode,
            title: `${kilnLabel} Firing Lot — ${run.firingDate}`,
            profileId: terracottaProfile.id,
            profileKey: 'TERRACOTTA_KILN',
            kilnType: run.kilnType,
            sikaReadyUnits: run.sikaPreFilledCount,
            status: isMay20China ? 'PARTIALLY_DEPLOYED' : 'VALIDATED_READY',
            totalUnits: Math.max(1, run.goodBricks),
            deployedUnits: isMay20China ? 164 : 0,
            activeRevisionNumber: 1,
            latestMixScore: rtpEval.totalScore,
            latestSuitability: rtpEval.suitability,
            mixSummaryText: rtpSummary,
            qrPayloadUrl: `${APP_URL}/scan/${run.firingCode}`,
            notes: run.firingCurveNotes,
            createdById: faculty.id,
            validatedById: faculty.id,
            validatedAt: normalizeUtcDate(run.firingDate),
            createdAt: normalizeUtcDate(run.firingDate),
            revisions: {
              create: {
                revisionNumber: 1,
                inputsJson: rtpInputs as Prisma.InputJsonValue,
                evaluationJson: rtpEval as unknown as Prisma.InputJsonValue,
                score: rtpEval.totalScore,
                suitability: rtpEval.suitability,
                ruleProfileVersion: 1,
                createdById: faculty.id,
                createdAt: normalizeUtcDate(run.firingDate),
              },
            },
            curingLogs: {
              create: {
                stage: 'KILN_FIRING',
                dayNumber: 7,
                moistureOrTempNotes: `${kilnLabel}: ${run.bricksLoaded} loaded → ${run.goodBricks} good, ${run.hairlineCracks} hairline, ${run.majorCracks} major cracks (${run.peakTempC} °C / ${run.firingHours} hrs).`,
                recordedById: technician.id,
                recordedAt: normalizeUtcDate(run.firingDate),
              },
            },
            qcInspections: {
              create: {
                result: 'PASSED',
                revisionNumber: 1,
                surfaceIntegrity: `${run.goodBricks}/${run.bricksLoaded} usable terracotta bricks (${Math.round((run.goodBricks / Math.max(1, run.bricksLoaded)) * 100)}% yield)`,
                structuralNotes: run.firingCurveNotes || 'Kiln firing yield verified.',
                validationStatus: 'VALIDATED',
                inspectedById: technician.id,
                validatedById: faculty.id,
                validatedAt: normalizeUtcDate(run.firingDate),
                inspectedAt: normalizeUtcDate(run.firingDate),
              },
            },
          },
        });
        linkedBatchId = batch.id;
        if (isMay20China) mayChinaBatchId = batch.id;
      }

      await prisma.kilnFiringRun.create({
        data: {
          firingCode: run.firingCode,
          firingDate: normalizeUtcDate(run.firingDate),
          kilnType: run.kilnType,
          bricksLoaded: run.bricksLoaded,
          goodBricks: run.goodBricks,
          hairlineCracks: run.hairlineCracks,
          majorCracks: run.majorCracks,
          overBurntCount: run.overBurntCount,
          accidentalDamage: run.accidentalDamage,
          peakTempC: run.peakTempC,
          firingHours: run.firingHours,
          sikaPreFilledCount: run.sikaPreFilledCount,
          firingCurveNotes: run.firingCurveNotes,
          batchId: linkedBatchId,
          recordedById: technician.id,
        },
      });
    }
  }

  // Seed Real Dispatches (Pujada Bay Deployments, Cebu Shipment, Davao Exhibit + Return)
  const existingDispatches = await prisma.brickDispatch.count();
  if (existingDispatches === 0) {
    let mayDeploymentId: string | null = null;
    if (mayChinaBatchId) {
      const mayDep = await prisma.deployment.create({
        data: {
          batchId: mayChinaBatchId,
          siteName: 'Pujada Bay — May 25 China Kiln Expansion Array',
          municipality: 'City of Mati',
          latitude: 6.9065,
          longitude: 126.2335,
          gpsAccuracyMeters: 2.9,
          waterDepthMeters: 9.2,
          unitsDeployed: 164,
          reefUnitCodeRange: 'RT-CHINA-2026-004 (May 25 300-brick multi-lot deployment)',
          deploymentDate: normalizeUtcDate('2026-05-25'),
          notes: 'Part of the 300-brick May 25, 2026 Pujada Bay deployment sourced from China Kiln terracotta lots.',
          recordedById: faculty.id,
          validatedById: faculty.id,
        },
      });
      mayDeploymentId = mayDep.id;
    }

    await prisma.brickDispatch.createMany({
      data: REAL_ACRPF_JOURNAL_DATA.dispatches.map((d) => ({
        dispatchDate: normalizeUtcDate(d.dispatchDate),
        dispatchType: d.dispatchType,
        destinationName: d.destinationName,
        recipientName: d.recipientName,
        quantityOut: d.quantityOut,
        sikaPreFilledUsed: d.sikaPreFilledUsed,
        quantityReturned: d.quantityReturned,
        damagedOnReturn: d.damagedOnReturn,
        retainedByRecipient: d.retainedByRecipient,
        returnDate: d.returnDate ? normalizeUtcDate(d.returnDate) : null,
        remarks: d.remarks,
        batchId: d.dispatchDate === '2026-05-25' ? mayChinaBatchId : null,
        deploymentId: d.dispatchDate === '2026-05-25' ? mayDeploymentId : null,
        recordedById: faculty.id,
      })),
    });
  }

  // Seed Real March 16, 2026 Physical Inventory Audit Snapshot
  const existingAudits = await prisma.physicalInventoryAudit.count();
  if (existingAudits === 0) {
    for (const a of REAL_ACRPF_JOURNAL_DATA.physicalAudits) {
      await prisma.physicalInventoryAudit.create({
        data: {
          auditDate: normalizeUtcDate(a.auditDate),
          airDriedCount: a.airDriedCount,
          firedTotalCount: a.firedTotalCount,
          goodWithoutSika: a.goodWithoutSika,
          goodWithSika: a.goodWithSika,
          crackedCount: a.crackedCount,
          porosityTestingCount: a.porosityTestingCount,
          displayCount: a.displayCount,
          testedDestroyedCount: a.testedDestroyedCount,
          unreturnedCount: a.unreturnedCount,
          oldModelCount: a.oldModelCount,
          ledgerAirDriedSnapshot: 565,
          ledgerFiredSnapshot: 432,
          airDriedVariance: a.airDriedCount - 565,
          firedVariance: a.firedTotalCount - 432,
          appliedAsBaseline: true,
          notes: a.notes,
          recordedById: faculty.id,
        },
      });
    }
  }

  // Seed Weekly Staff Task Rotation Schedules (Niño, Ross, Edward, Carlo, Aljon)
  const existingSchedules = await prisma.staffRotationSchedule.count();
  if (existingSchedules === 0) {
    console.log('📅 Seeding DOrSU ACRPF Staff Rotation Schedules (5-Day 16 & 4-Day+WFH 20)...');
    for (const sched of REAL_ACRPF_JOURNAL_DATA.schedules) {
      await prisma.staffRotationSchedule.create({
        data: {
          name: sched.name,
          templateType: sched.templateType,
          isActive: sched.isActive,
          dailyBrickTarget: sched.dailyBrickTarget,
          dailyClayTargetKg: sched.dailyClayTargetKg,
          dryMixFormulaNote: sched.dryMixFormulaNote,
          updatedById: faculty.id,
          slots: {
            create: sched.slots.map((s) => ({
              taskCategory: s.taskCategory,
              dayOfWeek: s.dayOfWeek,
              assignedNames: s.assignedNames,
              backupNames: s.backupNames,
              isWfh: s.isWfh,
              targetText: s.targetText,
              remarks: s.remarks,
            })),
          },
        },
      });
    }
  }

  console.log('✅ ReefTrack V2 seed complete!');
}

main()
  .catch((err) => {
    console.error('❌ Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
