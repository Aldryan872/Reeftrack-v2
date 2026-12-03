-- ReefTrack V2 Security Hardening Migration
-- Adds session revocation version counter and cleans up ActivityLog/redundant indexes non-destructively.

ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "tokenVersion" INTEGER NOT NULL DEFAULT 1;

CREATE INDEX IF NOT EXISTS "ActivityLog_userId_createdAt_idx" ON "ActivityLog"("userId", "createdAt");

DROP INDEX IF EXISTS "MixtureRevision_batchId_idx";
DROP INDEX IF EXISTS "DailyBrickLog_logDate_idx";
DROP INDEX IF EXISTS "DailyClayMixLog_logDate_idx";
