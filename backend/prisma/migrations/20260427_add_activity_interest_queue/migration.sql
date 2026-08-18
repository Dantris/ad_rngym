-- CreateTable
CREATE TABLE "ActivityInterest" (
    "id" TEXT NOT NULL,
    "activityId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ActivityInterest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ActivityInterest_activityId_userId_key" ON "ActivityInterest"("activityId", "userId");

-- CreateIndex
CREATE INDEX "ActivityInterest_activityId_createdAt_idx" ON "ActivityInterest"("activityId", "createdAt");

-- CreateIndex
CREATE INDEX "ActivityInterest_userId_createdAt_idx" ON "ActivityInterest"("userId", "createdAt");

-- AddForeignKey
ALTER TABLE "ActivityInterest" ADD CONSTRAINT "ActivityInterest_activityId_fkey" FOREIGN KEY ("activityId") REFERENCES "Activity"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActivityInterest" ADD CONSTRAINT "ActivityInterest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
