import {
  Inject,
  Injectable,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { SearchOutbox, SearchOutboxStatus } from '@prisma/client';
import { SEARCH_ENGINE_PORT } from 'src/infrastructure/search/search-engine.port';
import type { SearchEnginePort } from 'src/infrastructure/search/search-engine.port';
import { DatabaseService } from 'src/database/database.service';
import { MyLoggerService } from 'src/my-logger/my-logger.service';
import {
  PostOutboxPayload,
  SearchEntityType,
  SearchOperationType,
  UserOutboxPayload,
} from './search-sync.types';

const USERS_INDEX = 'users';
const POSTS_INDEX = 'posts';
const DEFAULT_POLL_INTERVAL_MS = 3000;
const DEFAULT_BATCH_SIZE = 50;

@Injectable()
export class SearchSyncWorkerService implements OnModuleInit, OnModuleDestroy {
  private running = false;
  private readonly pollIntervalMs: number;
  private readonly batchSize: number;

  constructor(
    private readonly database: DatabaseService,
    @Inject(SEARCH_ENGINE_PORT)
    private readonly searchEngine: SearchEnginePort,
    private readonly logger: MyLoggerService,
  ) {
    this.logger.setContext(SearchSyncWorkerService.name);
    const envPoll = Number(process.env.SEARCH_OUTBOX_POLL_INTERVAL_MS);
    const envBatch = Number(process.env.SEARCH_OUTBOX_BATCH_SIZE);
    this.pollIntervalMs =
      Number.isFinite(envPoll) && envPoll >= 500
        ? Math.floor(envPoll)
        : DEFAULT_POLL_INTERVAL_MS;
    this.batchSize =
      Number.isFinite(envBatch) && envBatch >= 1
        ? Math.floor(envBatch)
        : DEFAULT_BATCH_SIZE;
  }

  onModuleInit() {
    this.running = true;
    void this.runLoop();
  }

  onModuleDestroy() {
    this.running = false;
  }

  private async runLoop() {
    while (this.running) {
      try {
        await this.processBatch();
      } catch (error) {
        this.logger.error(
          'Unexpected outbox processing loop error',
          error instanceof Error ? error.stack : undefined,
        );
      }
      await this.sleep(this.pollIntervalMs);
    }
  }

  private async processBatch() {
    const now = new Date();
    const entries = await this.database.searchOutbox.findMany({
      where: {
        status: SearchOutboxStatus.PENDING,
        nextRetryAt: { lte: now },
      },
      orderBy: [{ createdAt: 'asc' }],
      take: this.batchSize,
    });

    if (entries.length === 0) {
      return;
    }

    for (const entry of entries) {
      await this.processEntry(entry);
    }
  }

  private async processEntry(entry: SearchOutbox) {
    try {
      await this.syncToElasticsearch(entry);

      await this.database.searchOutbox.update({
        where: { id: entry.id },
        data: {
          status: SearchOutboxStatus.PROCESSED,
          processedAt: new Date(),
          lastError: null,
        },
      });
    } catch (error) {
      const attempts = entry.attempts + 1;
      const stack =
        error instanceof Error
          ? error.stack
          : 'Unknown Elasticsearch sync worker error';
      const message = error instanceof Error ? error.message : 'Unknown error';
      const shouldFail = attempts >= entry.maxAttempts;

      await this.database.searchOutbox.update({
        where: { id: entry.id },
        data: {
          attempts,
          status: shouldFail
            ? SearchOutboxStatus.FAILED
            : SearchOutboxStatus.PENDING,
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

  private async syncToElasticsearch(entry: SearchOutbox) {
    if (
      entry.entityType === SearchEntityType.USER &&
      entry.operation === SearchOperationType.UPSERT
    ) {
      const payload = this.assertUserPayload(entry.payload, entry.id);
      await this.searchEngine.indexDocument(
        USERS_INDEX,
        entry.entityId,
        payload,
      );
      return;
    }

    if (
      entry.entityType === SearchEntityType.USER &&
      entry.operation === SearchOperationType.DELETE
    ) {
      await this.searchEngine.deleteDocument(USERS_INDEX, entry.entityId);
      return;
    }

    if (
      entry.entityType === SearchEntityType.POST &&
      entry.operation === SearchOperationType.UPSERT
    ) {
      const payload = this.assertPostPayload(entry.payload, entry.id);
      await this.searchEngine.indexDocument(
        POSTS_INDEX,
        entry.entityId,
        payload,
      );
      return;
    }

    if (
      entry.entityType === SearchEntityType.POST &&
      entry.operation === SearchOperationType.DELETE
    ) {
      await this.searchEngine.deleteDocument(POSTS_INDEX, entry.entityId);
      return;
    }

    throw new Error(
      `Unsupported search outbox event: ${entry.entityType}:${entry.operation}`,
    );
  }

  private assertUserPayload(
    payload: unknown,
    eventId: string,
  ): UserOutboxPayload {
    if (!this.isRecord(payload)) {
      throw new Error(`Missing user payload in outbox event ${eventId}`);
    }

    const id = payload.id;
    const name = payload.name;
    const handle = payload.handle;
    const username = payload.username;
    const bio = payload.bio;

    if (typeof id !== 'string' || typeof name !== 'string') {
      throw new Error(`Invalid user payload in outbox event ${eventId}`);
    }
    if (handle !== null && typeof handle !== 'string') {
      throw new Error(`Invalid user handle in outbox event ${eventId}`);
    }
    if (username !== null && typeof username !== 'string') {
      throw new Error(`Invalid user username in outbox event ${eventId}`);
    }
    if (bio !== null && bio !== undefined && typeof bio !== 'string') {
      throw new Error(`Invalid user bio in outbox event ${eventId}`);
    }

    return {
      id,
      name,
      handle: handle ?? null,
      username: username ?? null,
      bio: bio ?? null,
    };
  }

  private assertPostPayload(
    payload: unknown,
    eventId: string,
  ): PostOutboxPayload {
    if (!this.isRecord(payload)) {
      throw new Error(`Missing post payload in outbox event ${eventId}`);
    }

    const id = payload.id;
    const content = payload.content;
    const authorId = payload.authorId;
    const author_id = payload.author_id;
    const createdAt = payload.createdAt;
    const created_at = payload.created_at;

    if (
      typeof id !== 'string' ||
      typeof content !== 'string' ||
      typeof authorId !== 'string' ||
      typeof author_id !== 'string' ||
      typeof createdAt !== 'string' ||
      typeof created_at !== 'string'
    ) {
      throw new Error(`Invalid post payload in outbox event ${eventId}`);
    }

    return {
      id,
      content,
      authorId,
      author_id,
      createdAt,
      created_at,
    };
  }

  private isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null;
  }

  private backoffMs(attempt: number) {
    const base = Math.min(2 ** attempt, 64);
    return base * 1000;
  }

  private async sleep(ms: number) {
    await new Promise((resolve) => setTimeout(resolve, ms));
  }
}
