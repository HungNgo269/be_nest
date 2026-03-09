-- CreateEnum
CREATE TYPE "AuthEvent" AS ENUM ('REGISTER', 'LOGIN');

-- CreateTable
CREATE TABLE "LoginLog" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "event" "AuthEvent" NOT NULL,
  "ipAddress" VARCHAR(45),
  "ipLat" DECIMAL(9,6),
  "ipLng" DECIMAL(9,6),
  "ipCity" VARCHAR(100),
  "ipRegion" VARCHAR(100),
  "ipCountry" VARCHAR(2),
  "ipIsp" VARCHAR(100),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "LoginLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "LoginLog_userId_createdAt_idx" ON "LoginLog"("userId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "LoginLog_ipAddress_idx" ON "LoginLog"("ipAddress");

-- AddForeignKey
ALTER TABLE "LoginLog" ADD CONSTRAINT "LoginLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
