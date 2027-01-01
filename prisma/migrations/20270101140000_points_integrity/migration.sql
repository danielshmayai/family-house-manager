-- AlterTable
ALTER TABLE "Activity" ADD COLUMN "archivedAt" DATETIME;

-- AlterTable
ALTER TABLE "Category" ADD COLUMN "archivedAt" DATETIME;

-- AlterTable
ALTER TABLE "Event" ADD COLUMN "userTaskId" TEXT;

-- AlterTable
ALTER TABLE "UserTask" ADD COLUMN "bonusEventId" TEXT;

-- CreateIndex
CREATE INDEX "Activity_categoryId_idx" ON "Activity"("categoryId");

-- CreateIndex
CREATE INDEX "Category_householdId_idx" ON "Category"("householdId");

-- CreateIndex
CREATE UNIQUE INDEX "Event_userTaskId_key" ON "Event"("userTaskId");

-- CreateIndex
CREATE INDEX "Event_householdId_occurredAt_idx" ON "Event"("householdId", "occurredAt");

-- CreateIndex
CREATE INDEX "Event_recordedById_activityId_occurredAt_idx" ON "Event"("recordedById", "activityId", "occurredAt");

-- CreateIndex
CREATE INDEX "OtpCode_email_idx" ON "OtpCode"("email");

-- CreateIndex
CREATE INDEX "RecurringPayment_isActive_nextPayAt_idx" ON "RecurringPayment"("isActive", "nextPayAt");

-- CreateIndex
CREATE INDEX "RecurringPayment_householdId_idx" ON "RecurringPayment"("householdId");

-- CreateIndex
CREATE INDEX "User_householdId_idx" ON "User"("householdId");

-- CreateIndex
CREATE INDEX "UserTask_assignedToId_isCompleted_idx" ON "UserTask"("assignedToId", "isCompleted");

-- CreateIndex
CREATE INDEX "UserTask_householdId_idx" ON "UserTask"("householdId");

-- CreateIndex
CREATE INDEX "WalletRequest_householdId_status_idx" ON "WalletRequest"("householdId", "status");

-- CreateIndex
CREATE INDEX "WalletRequest_userId_idx" ON "WalletRequest"("userId");

-- CreateIndex
CREATE INDEX "WalletTransaction_walletId_createdAt_idx" ON "WalletTransaction"("walletId", "createdAt");

