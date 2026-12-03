-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('FACULTY_RESEARCHER', 'STUDENT_TECHNICIAN', 'BFAR_LGU_OFFICIAL');

-- CreateEnum
CREATE TYPE "AccountStatus" AS ENUM ('ACTIVE', 'PENDING_APPROVAL', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "RuleProfileKey" AS ENUM ('STABILIZED_CLAY', 'TERRACOTTA_KILN');

-- CreateEnum
CREATE TYPE "BatchStatus" AS ENUM ('DRAFT_PENDING_REVIEW', 'REVISION_REQUIRED', 'CURING', 'QC_INSPECTION', 'QC_FAILED', 'VALIDATED_READY', 'PARTIALLY_DEPLOYED', 'FULLY_DEPLOYED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "SuitabilityTier" AS ENUM ('OPTIMAL', 'ACCEPTABLE', 'NEEDS_REVISION');

-- CreateEnum
CREATE TYPE "CuringStage" AS ENUM ('MIXING', 'MOLDING_PRINTING', 'WET_CURING', 'AMBIENT_DRYING', 'KILN_FIRING', 'COOLING_COMPLETE');

-- CreateEnum
CREATE TYPE "QcResult" AS ENUM ('PASSED', 'FAILED');

-- CreateEnum
CREATE TYPE "StructuralCondition" AS ENUM ('INTACT', 'MINOR_CRACKING', 'DISPLACED', 'DAMAGED');

-- CreateEnum
CREATE TYPE "ReefHealthStatus" AS ENUM ('EXCELLENT', 'GOOD', 'FAIR', 'DEGRADED');

-- CreateEnum
CREATE TYPE "ValidationStatus" AS ENUM ('PENDING_REVIEW', 'VALIDATED');

-- CreateEnum
CREATE TYPE "AttestationStatus" AS ENUM ('COMPLIANT_VERIFIED', 'FLAGGED_FOR_REVIEW');

-- CreateEnum
CREATE TYPE "LoginOutcome" AS ENUM ('SUCCESS', 'FAILED', 'PENDING_BLOCKED');

-- CreateEnum
CREATE TYPE "QrScanSource" AS ENUM ('CAMERA', 'MANUAL', 'DIRECT_URL');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" "UserRole" NOT NULL,
    "accountStatus" "AccountStatus" NOT NULL DEFAULT 'ACTIVE',
    "organization" TEXT NOT NULL DEFAULT 'DOrSU ACRPF',
    "createdById" TEXT,
    "preferencesJson" JSONB NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PasswordResetToken" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "createdByAdminId" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PasswordResetToken_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MixtureRuleProfile" (
    "id" TEXT NOT NULL,
    "key" "RuleProfileKey" NOT NULL,
    "name" TEXT NOT NULL,
    "shortLabel" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 1,
    "rulesJson" JSONB NOT NULL,
    "validatedByEngineerName" TEXT,
    "engineerPrcLicenseNo" TEXT,
    "engineerValidatedAt" TIMESTAMP(3),
    "engineeringBasisNotes" TEXT,
    "updatedById" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MixtureRuleProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Batch" (
    "id" TEXT NOT NULL,
    "batchCode" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "profileKey" "RuleProfileKey" NOT NULL DEFAULT 'STABILIZED_CLAY',
    "status" "BatchStatus" NOT NULL DEFAULT 'DRAFT_PENDING_REVIEW',
    "totalUnits" INTEGER NOT NULL DEFAULT 20,
    "deployedUnits" INTEGER NOT NULL DEFAULT 0,
    "activeRevisionNumber" INTEGER NOT NULL DEFAULT 1,
    "latestMixScore" INTEGER NOT NULL DEFAULT 0,
    "latestSuitability" "SuitabilityTier" NOT NULL DEFAULT 'NEEDS_REVISION',
    "mixSummaryText" TEXT NOT NULL,
    "qrPayloadUrl" TEXT NOT NULL,
    "notes" TEXT,
    "createdById" TEXT NOT NULL,
    "validatedById" TEXT,
    "validatedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Batch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "QrScanEvent" (
    "id" TEXT NOT NULL,
    "batchId" TEXT NOT NULL,
    "scannedById" TEXT NOT NULL,
    "source" "QrScanSource" NOT NULL DEFAULT 'DIRECT_URL',
    "deviceLabel" TEXT NOT NULL DEFAULT 'Web Browser',
    "ipAddress" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "QrScanEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MixtureRevision" (
    "id" TEXT NOT NULL,
    "batchId" TEXT NOT NULL,
    "revisionNumber" INTEGER NOT NULL,
    "inputsJson" JSONB NOT NULL,
    "evaluationJson" JSONB NOT NULL,
    "score" INTEGER NOT NULL,
    "suitability" "SuitabilityTier" NOT NULL,
    "ruleProfileVersion" INTEGER NOT NULL DEFAULT 1,
    "reasonForRevision" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MixtureRevision_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CuringLog" (
    "id" TEXT NOT NULL,
    "batchId" TEXT NOT NULL,
    "stage" "CuringStage" NOT NULL,
    "dayNumber" INTEGER NOT NULL,
    "moistureOrTempNotes" TEXT NOT NULL,
    "recordedById" TEXT NOT NULL,
    "recordedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CuringLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "QualityInspection" (
    "id" TEXT NOT NULL,
    "batchId" TEXT NOT NULL,
    "revisionNumber" INTEGER NOT NULL,
    "result" "QcResult" NOT NULL,
    "surfaceIntegrity" TEXT NOT NULL,
    "structuralNotes" TEXT NOT NULL,
    "validationStatus" "ValidationStatus" NOT NULL DEFAULT 'PENDING_REVIEW',
    "inspectedById" TEXT NOT NULL,
    "validatedById" TEXT,
    "validatedAt" TIMESTAMP(3),
    "inspectedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "QualityInspection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Deployment" (
    "id" TEXT NOT NULL,
    "batchId" TEXT NOT NULL,
    "siteName" TEXT NOT NULL,
    "municipality" TEXT NOT NULL DEFAULT 'City of Mati',
    "latitude" DOUBLE PRECISION NOT NULL,
    "longitude" DOUBLE PRECISION NOT NULL,
    "gpsAccuracyMeters" DOUBLE PRECISION,
    "waterDepthMeters" DOUBLE PRECISION,
    "unitsDeployed" INTEGER NOT NULL,
    "reefUnitCodeRange" TEXT,
    "deploymentDate" TIMESTAMP(3) NOT NULL,
    "notes" TEXT,
    "recordedById" TEXT NOT NULL,
    "validatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Deployment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MonitoringLog" (
    "id" TEXT NOT NULL,
    "deploymentId" TEXT NOT NULL,
    "monitoringDate" TIMESTAMP(3) NOT NULL,
    "structuralCondition" "StructuralCondition" NOT NULL,
    "reefHealthStatus" "ReefHealthStatus" NOT NULL,
    "coralRecruitCount" INTEGER NOT NULL DEFAULT 0,
    "avgCoralGrowthCm" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "biocolonizationPercent" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "fishAbundanceNotes" TEXT,
    "waterTempC" DOUBLE PRECISION,
    "visibilityMeters" DOUBLE PRECISION,
    "fieldNotes" TEXT NOT NULL,
    "validationStatus" "ValidationStatus" NOT NULL DEFAULT 'PENDING_REVIEW',
    "recordedById" TEXT NOT NULL,
    "validatedById" TEXT,
    "validatedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MonitoringLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MonitoringAttachment" (
    "id" TEXT NOT NULL,
    "monitoringLogId" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "storageUrl" TEXT NOT NULL,
    "uploadedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MonitoringAttachment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RegulatoryAudit" (
    "id" TEXT NOT NULL,
    "batchId" TEXT,
    "deploymentId" TEXT,
    "auditorId" TEXT NOT NULL,
    "attestationStatus" "AttestationStatus" NOT NULL,
    "remarks" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RegulatoryAudit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SusEvaluationResponse" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "roleSnapshot" "UserRole" NOT NULL,
    "answersJson" JSONB NOT NULL,
    "susScore" DOUBLE PRECISION NOT NULL,
    "qualitativeNotes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SusEvaluationResponse_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ActivityLog" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "action" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'CATALOG',
    "entityType" TEXT NOT NULL,
    "entityId" TEXT,
    "summary" TEXT NOT NULL,
    "metadataJson" JSONB NOT NULL DEFAULT '{}',
    "ipAddress" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ActivityLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LoginHistory" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "emailAttempted" TEXT NOT NULL,
    "roleSnapshot" "UserRole",
    "status" "LoginOutcome" NOT NULL,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "deviceLabel" TEXT NOT NULL DEFAULT 'Web Browser',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LoginHistory_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "User_role_accountStatus_idx" ON "User"("role", "accountStatus");

-- CreateIndex
CREATE UNIQUE INDEX "PasswordResetToken_tokenHash_key" ON "PasswordResetToken"("tokenHash");

-- CreateIndex
CREATE INDEX "PasswordResetToken_userId_expiresAt_idx" ON "PasswordResetToken"("userId", "expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "MixtureRuleProfile_key_key" ON "MixtureRuleProfile"("key");

-- CreateIndex
CREATE UNIQUE INDEX "Batch_batchCode_key" ON "Batch"("batchCode");

-- CreateIndex
CREATE INDEX "Batch_status_idx" ON "Batch"("status");

-- CreateIndex
CREATE INDEX "Batch_profileKey_idx" ON "Batch"("profileKey");

-- CreateIndex
CREATE INDEX "Batch_createdAt_idx" ON "Batch"("createdAt");

-- CreateIndex
CREATE INDEX "QrScanEvent_batchId_createdAt_idx" ON "QrScanEvent"("batchId", "createdAt");

-- CreateIndex
CREATE INDEX "QrScanEvent_scannedById_createdAt_idx" ON "QrScanEvent"("scannedById", "createdAt");

-- CreateIndex
CREATE INDEX "MixtureRevision_batchId_idx" ON "MixtureRevision"("batchId");

-- CreateIndex
CREATE UNIQUE INDEX "MixtureRevision_batchId_revisionNumber_key" ON "MixtureRevision"("batchId", "revisionNumber");

-- CreateIndex
CREATE INDEX "CuringLog_batchId_recordedAt_idx" ON "CuringLog"("batchId", "recordedAt");

-- CreateIndex
CREATE INDEX "QualityInspection_batchId_inspectedAt_idx" ON "QualityInspection"("batchId", "inspectedAt");

-- CreateIndex
CREATE INDEX "Deployment_batchId_idx" ON "Deployment"("batchId");

-- CreateIndex
CREATE INDEX "Deployment_municipality_idx" ON "Deployment"("municipality");

-- CreateIndex
CREATE INDEX "MonitoringLog_deploymentId_monitoringDate_idx" ON "MonitoringLog"("deploymentId", "monitoringDate");

-- CreateIndex
CREATE INDEX "MonitoringLog_validationStatus_idx" ON "MonitoringLog"("validationStatus");

-- CreateIndex
CREATE INDEX "MonitoringAttachment_monitoringLogId_idx" ON "MonitoringAttachment"("monitoringLogId");

-- CreateIndex
CREATE INDEX "RegulatoryAudit_batchId_idx" ON "RegulatoryAudit"("batchId");

-- CreateIndex
CREATE INDEX "RegulatoryAudit_deploymentId_idx" ON "RegulatoryAudit"("deploymentId");

-- CreateIndex
CREATE INDEX "RegulatoryAudit_createdAt_idx" ON "RegulatoryAudit"("createdAt");

-- CreateIndex
CREATE INDEX "SusEvaluationResponse_roleSnapshot_createdAt_idx" ON "SusEvaluationResponse"("roleSnapshot", "createdAt");

-- CreateIndex
CREATE INDEX "ActivityLog_category_createdAt_idx" ON "ActivityLog"("category", "createdAt");

-- CreateIndex
CREATE INDEX "ActivityLog_entityType_entityId_idx" ON "ActivityLog"("entityType", "entityId");

-- CreateIndex
CREATE INDEX "LoginHistory_userId_createdAt_idx" ON "LoginHistory"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "LoginHistory_emailAttempted_status_createdAt_idx" ON "LoginHistory"("emailAttempted", "status", "createdAt");

-- CreateIndex
CREATE INDEX "LoginHistory_ipAddress_status_createdAt_idx" ON "LoginHistory"("ipAddress", "status", "createdAt");

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PasswordResetToken" ADD CONSTRAINT "PasswordResetToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PasswordResetToken" ADD CONSTRAINT "PasswordResetToken_createdByAdminId_fkey" FOREIGN KEY ("createdByAdminId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MixtureRuleProfile" ADD CONSTRAINT "MixtureRuleProfile_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Batch" ADD CONSTRAINT "Batch_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "MixtureRuleProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Batch" ADD CONSTRAINT "Batch_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Batch" ADD CONSTRAINT "Batch_validatedById_fkey" FOREIGN KEY ("validatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QrScanEvent" ADD CONSTRAINT "QrScanEvent_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "Batch"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QrScanEvent" ADD CONSTRAINT "QrScanEvent_scannedById_fkey" FOREIGN KEY ("scannedById") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MixtureRevision" ADD CONSTRAINT "MixtureRevision_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "Batch"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MixtureRevision" ADD CONSTRAINT "MixtureRevision_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CuringLog" ADD CONSTRAINT "CuringLog_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "Batch"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CuringLog" ADD CONSTRAINT "CuringLog_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QualityInspection" ADD CONSTRAINT "QualityInspection_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "Batch"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QualityInspection" ADD CONSTRAINT "QualityInspection_inspectedById_fkey" FOREIGN KEY ("inspectedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QualityInspection" ADD CONSTRAINT "QualityInspection_validatedById_fkey" FOREIGN KEY ("validatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Deployment" ADD CONSTRAINT "Deployment_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "Batch"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Deployment" ADD CONSTRAINT "Deployment_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Deployment" ADD CONSTRAINT "Deployment_validatedById_fkey" FOREIGN KEY ("validatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MonitoringLog" ADD CONSTRAINT "MonitoringLog_deploymentId_fkey" FOREIGN KEY ("deploymentId") REFERENCES "Deployment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MonitoringLog" ADD CONSTRAINT "MonitoringLog_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MonitoringLog" ADD CONSTRAINT "MonitoringLog_validatedById_fkey" FOREIGN KEY ("validatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MonitoringAttachment" ADD CONSTRAINT "MonitoringAttachment_monitoringLogId_fkey" FOREIGN KEY ("monitoringLogId") REFERENCES "MonitoringLog"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RegulatoryAudit" ADD CONSTRAINT "RegulatoryAudit_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "Batch"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RegulatoryAudit" ADD CONSTRAINT "RegulatoryAudit_deploymentId_fkey" FOREIGN KEY ("deploymentId") REFERENCES "Deployment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RegulatoryAudit" ADD CONSTRAINT "RegulatoryAudit_auditorId_fkey" FOREIGN KEY ("auditorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SusEvaluationResponse" ADD CONSTRAINT "SusEvaluationResponse_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActivityLog" ADD CONSTRAINT "ActivityLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LoginHistory" ADD CONSTRAINT "LoginHistory_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

