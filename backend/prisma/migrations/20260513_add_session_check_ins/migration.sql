CREATE TYPE "SessionCheckInStatus" AS ENUM ('ON_MY_WAY', 'RUNNING_LATE', 'ARRIVED');

ALTER TABLE "Activity"
ADD COLUMN     "creatorCheckInStatus" "SessionCheckInStatus",
ADD COLUMN     "creatorCheckInAt" TIMESTAMP(3),
ADD COLUMN     "acceptedCheckInStatus" "SessionCheckInStatus",
ADD COLUMN     "acceptedCheckInAt" TIMESTAMP(3);
