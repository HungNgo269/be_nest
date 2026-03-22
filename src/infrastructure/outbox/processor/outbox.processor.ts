import { Inject, Injectable } from '@nestjs/common';
import { OutboxEvent, OutboxStatus } from '@prisma/client';
import { DatabaseService } from 'src/database/database.service';
import { MyLoggerService } from 'src/my-logger/my-logger.service';
import {
  OUTBOX_TOPIC_HANDLERS,
  OutboxTopicHandler,
} from '../handlers/outbox-topic-handler.interface';

const DEFAULT_BATCH_SIZE = 50;
const PROCESSING_LEASE_MS = 5 * 60 * 1000;

@Injectable()
export class OutboxProcessor {
  private readonly batchSize: number;

  constructor(
    private readonly database: DatabaseService,
    @Inject(OUTBOX_TOPIC_HANDLERS)
    private readonly handlers: OutboxTopicHandler[],
    private readonly logger: MyLoggerService,
  ) {
    this.logger.setContext(OutboxProcessor.name);

    const envBatch = Number(process.env.OUTBOX_BATCH_SIZE);
    this.batchSize =
      Number.isFinite(envBatch) && envBatch >= 1
        ? Math.floor(envBatch)
        : DEFAULT_BATCH_SIZE;
  }

  async processBatch() {
    const entries = await this.claimBatch();

    if (entries.length === 0) {
      return;
    }

    for (const entry of entries) {
      await this.processEntry(entry);
    }
  }

  private async claimBatch(): Promise<OutboxEvent[]> {
    const leaseUntil = new Date(Date.now() + PROCESSING_LEASE_MS);

    return this.database.$transaction(async (tx) => {
      const claimed = await tx.$queryRaw<OutboxEvent[]>`
        SELECT *
        FROM "OutboxEvent"
        WHERE status = ${OutboxStatus.PENDING}::"OutboxStatus"
          AND "nextRetryAt" <= NOW()
        ORDER BY "createdAt" ASC
        LIMIT ${this.batchSize}
        FOR UPDATE SKIP LOCKED
      `;

      if (claimed.length === 0) {
        return [];
      }

      await tx.outboxEvent.updateMany({
        where: { id: { in: claimed.map((entry) => entry.id) } },
        data: { nextRetryAt: leaseUntil },
      });

      return claimed;
    });
  }

  private async processEntry(entry: OutboxEvent) {
    try {
      const handler = this.handlers.find((item) => item.supports(entry.topic));

      if (!handler) {
        throw new Error(`Unsupported outbox topic: ${entry.topic ?? ''}`);
      }

      await handler.handle(entry);

      await this.database.outboxEvent.update({
        where: { id: entry.id },
        data: {
          status: OutboxStatus.PROCESSED,
          processedAt: new Date(),
          lastError: null,
        },
      });
    } catch (error) {
      const attempts = entry.attempts + 1;
      const shouldFail = attempts >= entry.maxAttempts;
      const stack = error instanceof Error ? error.stack : undefined;
      const message = error instanceof Error ? error.message : 'Unknown error';

      await this.database.outboxEvent.update({
        where: { id: entry.id },
        data: {
          attempts,
          status: shouldFail ? OutboxStatus.FAILED : OutboxStatus.PENDING,
          nextRetryAt: shouldFail
            ? new Date()
            : new Date(Date.now() + this.backoffMs(attempts)),
          lastError: message.slice(0, 2000),
        },
      });

      if (shouldFail) {
        this.logger.error(
          `Outbox event ${entry.id} reached max attempts and is marked as FAILED`,
          stack,
        );
      } else {
        this.logger.warn(
          `Outbox event ${entry.id} failed attempt ${attempts}/${entry.maxAttempts}. Scheduled retry.`,
        );
      }
    }
  }

  private backoffMs(attempt: number) {
    const base = Math.min(2 ** attempt, 64);
    return base * 1000;
  }
}
