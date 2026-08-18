ALTER TYPE "SafetyReportReason"
ADD VALUE IF NOT EXISTS 'INAPPROPRIATE_FLIRTING_OR_SEXUAL_MESSAGE';

CREATE TYPE "ActivityInterestStatus" AS ENUM (
    'PENDING',
    'ACCEPTED',
    'DECLINED',
    'WAITLISTED',
    'CANCELED'
);

ALTER TABLE "Activity"
ADD COLUMN "maxParticipants" INTEGER NOT NULL DEFAULT 1;

ALTER TABLE "ActivityInterest"
ADD COLUMN "message" TEXT,
ADD COLUMN "status" "ActivityInterestStatus" NOT NULL DEFAULT 'PENDING',
ADD COLUMN "decidedAt" TIMESTAMP(3),
ADD COLUMN "decidedByUserId" TEXT;

CREATE INDEX "ActivityInterest_activityId_status_createdAt_idx"
ON "ActivityInterest"("activityId", "status", "createdAt");
