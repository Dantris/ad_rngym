-- CreateEnum
CREATE TYPE "SessionOutcome" AS ENUM ('COMPLETED', 'CANCELED', 'NO_SHOW');

-- AlterTable
ALTER TABLE "Activity"
ADD COLUMN "creatorOutcome" "SessionOutcome",
ADD COLUMN "acceptedOutcome" "SessionOutcome";
