-- Generalize search outbox into shared outbox event table (search + email)

CREATE TYPE "OutboxTopic" AS ENUM ('SEARCH', 'EMAIL');

CREATE TYPE "OutboxEventType" AS ENUM (
  'SEARCH_USER_UPSERT',
  'SEARCH_USER_DELETE',
  'SEARCH_POST_UPSERT',
  'SEARCH_POST_DELETE',
  'EMAIL_RESET_PASSWORD',
  'EMAIL_FORGOT_PASSWORD',
  'EMAIL_NEW_IP_LOGIN_ALERT',
  'EMAIL_LOGIN_OTP',
  'EMAIL_REGISTER_OTP'
);

ALTER TYPE "SearchOutboxStatus" RENAME TO "OutboxStatus";
ALTER TYPE "SearchEntityType" RENAME TO "OutboxAggregateType";

ALTER TABLE "SearchOutbox" RENAME TO "OutboxEvent";
ALTER TABLE "OutboxEvent" RENAME COLUMN "entityType" TO "aggregateType";
ALTER TABLE "OutboxEvent" RENAME COLUMN "entityId" TO "aggregateId";

ALTER TABLE "OutboxEvent"
  ADD COLUMN "topic" "OutboxTopic",
  ADD COLUMN "eventType" "OutboxEventType";

UPDATE "OutboxEvent"
SET
  "topic" = 'SEARCH'::"OutboxTopic",
  "eventType" = CASE
    WHEN "aggregateType" = 'USER'::"OutboxAggregateType" AND "operation" = 'UPSERT'::"SearchOperationType"
      THEN 'SEARCH_USER_UPSERT'::"OutboxEventType"
    WHEN "aggregateType" = 'USER'::"OutboxAggregateType" AND "operation" = 'DELETE'::"SearchOperationType"
      THEN 'SEARCH_USER_DELETE'::"OutboxEventType"
    WHEN "aggregateType" = 'POST'::"OutboxAggregateType" AND "operation" = 'UPSERT'::"SearchOperationType"
      THEN 'SEARCH_POST_UPSERT'::"OutboxEventType"
    WHEN "aggregateType" = 'POST'::"OutboxAggregateType" AND "operation" = 'DELETE'::"SearchOperationType"
      THEN 'SEARCH_POST_DELETE'::"OutboxEventType"
  END;

ALTER TABLE "OutboxEvent"
  ALTER COLUMN "topic" SET NOT NULL,
  ALTER COLUMN "eventType" SET NOT NULL,
  ALTER COLUMN "aggregateType" DROP NOT NULL,
  ALTER COLUMN "aggregateId" DROP NOT NULL;

ALTER TABLE "OutboxEvent" DROP COLUMN "operation";
DROP TYPE "SearchOperationType";

ALTER TABLE "OutboxEvent" RENAME CONSTRAINT "SearchOutbox_pkey" TO "OutboxEvent_pkey";

DROP INDEX IF EXISTS "SearchOutbox_status_nextRetryAt_idx";
DROP INDEX IF EXISTS "SearchOutbox_entityType_entityId_idx";
DROP INDEX IF EXISTS "SearchOutbox_createdAt_idx";

CREATE INDEX "OutboxEvent_topic_status_nextRetryAt_idx"
  ON "OutboxEvent"("topic", "status", "nextRetryAt");
CREATE INDEX "OutboxEvent_aggregateType_aggregateId_idx"
  ON "OutboxEvent"("aggregateType", "aggregateId");
CREATE INDEX "OutboxEvent_createdAt_idx"
  ON "OutboxEvent"("createdAt");
