import { PrismaClient, Prisma } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { DEFAULT_RULE_PROFILES } from '../src/lib/rule-engine/defaults';
import { getDefaultAcrpfSchedules } from '../src/lib/acrpf/parseWorkbook';

const prisma = new PrismaClient();

/**
 * Clean Production Bootstrap Script (`pnpm db:seed:prod`)
 * Seeds ONLY the initial Faculty/Researcher Super-Admin account and baseline
 * civil-engineering rule profiles — ZERO fake demo batches or sample accounts.
 */
async function main() {
  const adminEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const adminName = (process.env.ADMIN_FULL_NAME || 'DOrSU ACRPF Administrator').trim();
  const adminPassword = process.env.ADMIN_INITIAL_PASSWORD || '';

  if (!adminEmail || !adminPassword || adminPassword.length < 12) {
    throw new Error(
      'Production bootstrap requires ADMIN_EMAIL and ADMIN_INITIAL_PASSWORD (>= 12 chars) in environment variables.'
    );
  }

  console.log(`🌊 Bootstrapping ReefTrack V2 production database for ${adminEmail}...`);

  const passwordHash = await bcrypt.hash(adminPassword, 12);

  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      fullName: adminName,
      email: adminEmail,
      passwordHash,
      role: 'FACULTY_RESEARCHER',
      accountStatus: 'ACTIVE',
      organization: 'DOrSU Artificial Clay Reefs Production Facility (ACRPF)',
      preferencesJson: { darkMode: false, qrLabelFormat: 'thermal-4x2' },
    },
  });

  await prisma.mixtureRuleProfile.upsert({
    where: { key: 'TERRACOTTA_KILN' },
    update: {},
    create: {
      key: 'TERRACOTTA_KILN',
      name: DEFAULT_RULE_PROFILES.TERRACOTTA_KILN.name,
      shortLabel: DEFAULT_RULE_PROFILES.TERRACOTTA_KILN.shortLabel,
      description: DEFAULT_RULE_PROFILES.TERRACOTTA_KILN.description,
      isDefault: true,
      version: 1,
      rulesJson: DEFAULT_RULE_PROFILES.TERRACOTTA_KILN as unknown as Prisma.InputJsonValue,
      engineeringBasisNotes:
        'Primary DOrSU ACRPF production standard: 67.0% Taguibo Clay / 3.9% Calapagan Clay / 3.9% Fine Sand / 25.2% Water, 1,040 °C / 13 hr kiln curve.',
      updatedById: admin.id,
    },
  });

  await prisma.mixtureRuleProfile.upsert({
    where: { key: 'STABILIZED_CLAY' },
    update: {},
    create: {
      key: 'STABILIZED_CLAY',
      name: DEFAULT_RULE_PROFILES.STABILIZED_CLAY.name,
      shortLabel: DEFAULT_RULE_PROFILES.STABILIZED_CLAY.shortLabel,
      description: DEFAULT_RULE_PROFILES.STABILIZED_CLAY.description,
      isDefault: false,
      version: 1,
      rulesJson: DEFAULT_RULE_PROFILES.STABILIZED_CLAY as unknown as Prisma.InputJsonValue,
      engineeringBasisNotes:
        'Archived capstone civil-engineering reference formulation.',
      updatedById: admin.id,
    },
  });

  const existingSchedules = await prisma.staffRotationSchedule.count();
  if (existingSchedules === 0) {
    for (const sched of getDefaultAcrpfSchedules()) {
      await prisma.staffRotationSchedule.create({
        data: {
          name: sched.name,
          templateType: sched.templateType,
          isActive: sched.isActive,
          dailyBrickTarget: sched.dailyBrickTarget,
          dailyClayTargetKg: sched.dailyClayTargetKg,
          dryMixFormulaNote: sched.dryMixFormulaNote,
          updatedById: admin.id,
          slots: {
            create: sched.slots,
          },
        },
      });
    }
  }

  console.log('✅ Production bootstrap complete! Sign in as your Faculty Admin to provision staff accounts.');
}

main()
  .catch((err) => {
    console.error('❌ Production bootstrap failed:', err.message || err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
