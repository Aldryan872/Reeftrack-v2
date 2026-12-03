-- CreateEnum
CREATE TYPE "KilnType" AS ENUM ('REYES_SMALL', 'CHINA_LARGE');

-- CreateEnum
CREATE TYPE "BrickDispatchType" AS ENUM ('PUJADA_DEPLOYMENT', 'EXTERNAL_SHIPMENT', 'EXHIBIT_DISPLAY', 'POROSITY_TESTING', 'SAMPLED_DESTROYED', 'UNRETURNED_OTHER');

-- CreateEnum
CREATE TYPE "FacilityDowntimeTag" AS ENUM ('NONE', 'BROWNOUT', 'HEAVY_RAIN_WEATHER', 'PIN_EXTRUDER_ISSUE', 'MOTOR_COUPLING_DAMAGE', 'INSUFFICIENT_BASE_BOARDS', 'CLAY_HAULING_DELAY', 'CLAY_TOO_WET', 'UNEVEN_DRYING_FLOOR', 'RAIN_WASHED_GREENWARE', 'MINI_BRICKS_PRIORITY', 'HOLIDAY', 'WFH_SCHEDULE');

-- CreateEnum
CREATE TYPE "ScheduleTemplateType" AS ENUM ('FIVE_DAY_16', 'FOUR_DAY_WFH_20');

-- CreateEnum
CREATE TYPE "RotationTaskCategory" AS ENUM ('PRINTING', 'WET_MIXING_KNEADING', 'DRY_GRINDING_MIXING');

-- AlterTable
ALTER TABLE "Batch" ADD COLUMN     "kilnType" "KilnType",
ADD COLUMN     "sikaReadyUnits" INTEGER NOT NULL DEFAULT 0,
ALTER COLUMN "profileKey" SET DEFAULT 'TERRACOTTA_KILN',
ALTER COLUMN "totalUnits" SET DEFAULT 29;

-- CreateTable
CREATE TABLE "DailyBrickLog" (
    "id" TEXT NOT NULL,
    "logDate" TIMESTAMP(3) NOT NULL,
    "newlyPrinted" INTEGER NOT NULL DEFAULT 0,
    "miniBricksPrinted" INTEGER NOT NULL DEFAULT 0,
    "loadedToKiln" INTEGER NOT NULL DEFAULT 0,
    "reclaimedNewlyPrinted" INTEGER NOT NULL DEFAULT 0,
    "reclaimedAirDried" INTEGER NOT NULL DEFAULT 0,
    "preFilledSikaAvailable" INTEGER NOT NULL DEFAULT 0,
    "deployedOrDelivered" INTEGER NOT NULL DEFAULT 0,
    "crackedOrDamaged" INTEGER NOT NULL DEFAULT 0,
    "dailyTarget" INTEGER NOT NULL DEFAULT 16,
    "openingAirDried" INTEGER NOT NULL DEFAULT 0,
    "totalAirDried" INTEGER NOT NULL DEFAULT 0,
    "openingFired" INTEGER NOT NULL DEFAULT 0,
    "totalFiredUsable" INTEGER NOT NULL DEFAULT 0,
    "overallTotal" INTEGER NOT NULL DEFAULT 0,
    "dailyDeficit" INTEGER NOT NULL DEFAULT 0,
    "actualCountAirDried" INTEGER,
    "actualCountFired" INTEGER,
    "downtimeTag" "FacilityDowntimeTag" NOT NULL DEFAULT 'NONE',
    "secondaryTagsJson" JSONB NOT NULL DEFAULT '[]',
    "remarks" TEXT,
    "recordedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DailyBrickLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DailyClayMixLog" (
    "id" TEXT NOT NULL,
    "logDate" TIMESTAMP(3) NOT NULL,
    "availableTaguiboBags" DOUBLE PRECISION,
    "availableCalapaganKg" DOUBLE PRECISION,
    "availableFineSandKg" DOUBLE PRECISION,
    "soakedClayKg" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "soakedReclaimedKg" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "totalSoakedMixtureKg" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "preparedRtpKg" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "reclaimedRtpKg" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "totalAvailableRtpKg" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "usedRtpKgOverride" DOUBLE PRECISION,
    "usedRtpKg" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "remainingRtpKg" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "targetSoakedKg" DOUBLE PRECISION NOT NULL DEFAULT 200,
    "targetPreparedKg" DOUBLE PRECISION NOT NULL DEFAULT 200,
    "kgPerBrickEfficiency" DOUBLE PRECISION,
    "downtimeTag" "FacilityDowntimeTag" NOT NULL DEFAULT 'NONE',
    "remarks" TEXT,
    "recordedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DailyClayMixLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "KilnFiringRun" (
    "id" TEXT NOT NULL,
    "firingCode" TEXT NOT NULL,
    "firingDate" TIMESTAMP(3) NOT NULL,
    "kilnType" "KilnType" NOT NULL,
    "bricksLoaded" INTEGER NOT NULL,
    "goodBricks" INTEGER NOT NULL DEFAULT 0,
    "hairlineCracks" INTEGER NOT NULL DEFAULT 0,
    "majorCracks" INTEGER NOT NULL DEFAULT 0,
    "overBurntCount" INTEGER NOT NULL DEFAULT 0,
    "accidentalDamage" INTEGER NOT NULL DEFAULT 0,
    "peakTempC" DOUBLE PRECISION NOT NULL DEFAULT 1040,
    "firingHours" DOUBLE PRECISION NOT NULL DEFAULT 13,
    "sikaPreFilledCount" INTEGER NOT NULL DEFAULT 0,
    "firingCurveNotes" TEXT,
    "batchId" TEXT,
    "recordedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "KilnFiringRun_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BrickDispatch" (
    "id" TEXT NOT NULL,
    "dispatchDate" TIMESTAMP(3) NOT NULL,
    "dispatchType" "BrickDispatchType" NOT NULL,
    "destinationName" TEXT NOT NULL,
    "recipientName" TEXT,
    "quantityOut" INTEGER NOT NULL,
    "sikaPreFilledUsed" INTEGER NOT NULL DEFAULT 0,
    "quantityReturned" INTEGER NOT NULL DEFAULT 0,
    "damagedOnReturn" INTEGER NOT NULL DEFAULT 0,
    "retainedByRecipient" INTEGER NOT NULL DEFAULT 0,
    "returnDate" TIMESTAMP(3),
    "remarks" TEXT,
    "batchId" TEXT,
    "deploymentId" TEXT,
    "recordedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BrickDispatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PhysicalInventoryAudit" (
    "id" TEXT NOT NULL,
    "auditDate" TIMESTAMP(3) NOT NULL,
    "airDriedCount" INTEGER NOT NULL,
    "firedTotalCount" INTEGER NOT NULL,
    "goodWithoutSika" INTEGER NOT NULL DEFAULT 0,
    "goodWithSika" INTEGER NOT NULL DEFAULT 0,
    "crackedCount" INTEGER NOT NULL DEFAULT 0,
    "porosityTestingCount" INTEGER NOT NULL DEFAULT 0,
    "displayCount" INTEGER NOT NULL DEFAULT 0,
    "testedDestroyedCount" INTEGER NOT NULL DEFAULT 0,
    "unreturnedCount" INTEGER NOT NULL DEFAULT 0,
    "oldModelCount" INTEGER NOT NULL DEFAULT 0,
    "ledgerAirDriedSnapshot" INTEGER NOT NULL DEFAULT 0,
    "ledgerFiredSnapshot" INTEGER NOT NULL DEFAULT 0,
    "airDriedVariance" INTEGER NOT NULL DEFAULT 0,
    "firedVariance" INTEGER NOT NULL DEFAULT 0,
    "appliedAsBaseline" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT,
    "recordedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PhysicalInventoryAudit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StaffRotationSchedule" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "templateType" "ScheduleTemplateType" NOT NULL,
    "effectiveFrom" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "isActive" BOOLEAN NOT NULL DEFAULT false,
    "dailyBrickTarget" INTEGER NOT NULL DEFAULT 20,
    "dailyClayTargetKg" DOUBLE PRECISION NOT NULL DEFAULT 250,
    "dryMixFormulaNote" TEXT NOT NULL DEFAULT 'Follow per 100 kg mix: 67 kg Taguibo : 3.9 kg Calapagan : 3.9 kg Fine Sand : 25.2 kg Water',
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StaffRotationSchedule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StaffRotationSlot" (
    "id" TEXT NOT NULL,
    "scheduleId" TEXT NOT NULL,
    "taskCategory" "RotationTaskCategory" NOT NULL,
    "dayOfWeek" INTEGER NOT NULL,
    "assignedNames" TEXT NOT NULL,
    "backupNames" TEXT,
    "isWfh" BOOLEAN NOT NULL DEFAULT false,
    "targetText" TEXT NOT NULL,
    "remarks" TEXT,

    CONSTRAINT "StaffRotationSlot_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "DailyBrickLog_logDate_key" ON "DailyBrickLog"("logDate");

-- CreateIndex
CREATE INDEX "DailyBrickLog_logDate_idx" ON "DailyBrickLog"("logDate");

-- CreateIndex
CREATE INDEX "DailyBrickLog_downtimeTag_idx" ON "DailyBrickLog"("downtimeTag");

-- CreateIndex
CREATE UNIQUE INDEX "DailyClayMixLog_logDate_key" ON "DailyClayMixLog"("logDate");

-- CreateIndex
CREATE INDEX "DailyClayMixLog_logDate_idx" ON "DailyClayMixLog"("logDate");

-- CreateIndex
CREATE UNIQUE INDEX "KilnFiringRun_firingCode_key" ON "KilnFiringRun"("firingCode");

-- CreateIndex
CREATE INDEX "KilnFiringRun_firingDate_idx" ON "KilnFiringRun"("firingDate");

-- CreateIndex
CREATE INDEX "KilnFiringRun_kilnType_idx" ON "KilnFiringRun"("kilnType");

-- CreateIndex
CREATE INDEX "KilnFiringRun_batchId_idx" ON "KilnFiringRun"("batchId");

-- CreateIndex
CREATE INDEX "BrickDispatch_dispatchDate_idx" ON "BrickDispatch"("dispatchDate");

-- CreateIndex
CREATE INDEX "BrickDispatch_dispatchType_idx" ON "BrickDispatch"("dispatchType");

-- CreateIndex
CREATE INDEX "BrickDispatch_batchId_idx" ON "BrickDispatch"("batchId");

-- CreateIndex
CREATE INDEX "PhysicalInventoryAudit_auditDate_idx" ON "PhysicalInventoryAudit"("auditDate");

-- CreateIndex
CREATE INDEX "StaffRotationSchedule_isActive_idx" ON "StaffRotationSchedule"("isActive");

-- CreateIndex
CREATE INDEX "StaffRotationSlot_scheduleId_dayOfWeek_idx" ON "StaffRotationSlot"("scheduleId", "dayOfWeek");

-- CreateIndex
CREATE UNIQUE INDEX "StaffRotationSlot_scheduleId_taskCategory_dayOfWeek_key" ON "StaffRotationSlot"("scheduleId", "taskCategory", "dayOfWeek");

-- AddForeignKey
ALTER TABLE "DailyBrickLog" ADD CONSTRAINT "DailyBrickLog_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DailyClayMixLog" ADD CONSTRAINT "DailyClayMixLog_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "KilnFiringRun" ADD CONSTRAINT "KilnFiringRun_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "Batch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "KilnFiringRun" ADD CONSTRAINT "KilnFiringRun_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BrickDispatch" ADD CONSTRAINT "BrickDispatch_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "Batch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BrickDispatch" ADD CONSTRAINT "BrickDispatch_deploymentId_fkey" FOREIGN KEY ("deploymentId") REFERENCES "Deployment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BrickDispatch" ADD CONSTRAINT "BrickDispatch_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PhysicalInventoryAudit" ADD CONSTRAINT "PhysicalInventoryAudit_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StaffRotationSchedule" ADD CONSTRAINT "StaffRotationSchedule_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StaffRotationSlot" ADD CONSTRAINT "StaffRotationSlot_scheduleId_fkey" FOREIGN KEY ("scheduleId") REFERENCES "StaffRotationSchedule"("id") ON DELETE CASCADE ON UPDATE CASCADE;

