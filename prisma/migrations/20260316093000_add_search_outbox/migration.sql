-- CreateEnum
CREATE TYPE "SearchEntityType" AS ENUM ('USER', 'POST');

-- CreateEnum
CREATE TYPE "SearchOperationType" AS ENUM ('UPSERT', 'DELETE');

-- CreateEnum
CREATE TYPE "SearchOutboxStatus" AS ENUM ('PENDING', 'PROCESSED', 'FAILED');

-- CreateTable
CREATE TABLE "SearchOutbox" (
    "id" TEXT NOT NULL,
    "entityType" "SearchEntityType" NOT NULL,
    "entityId" TEXT NOT NULL,
    "operation" "SearchOperationType" NOT NULL,
    "payload" JSONB,
    "status" "SearchOutboxStatus" NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "maxAttempts" INTEGER NOT NULL DEFAULT 8,
    "nextRetryAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastError" TEXT,
    "processedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SearchOutbox_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SearchOutbox_status_nextRetryAt_idx" ON "SearchOutbox"("status", "nextRetryAt");

-- CreateIndex
CREATE INDEX "SearchOutbox_entityType_entityId_idx" ON "SearchOutbox"("entityType", "entityId");

-- CreateIndex
CREATE INDEX "SearchOutbox_createdAt_idx" ON "SearchOutbox"("createdAt");
