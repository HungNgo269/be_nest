import { Inject, Injectable } from '@nestjs/common';
import { OutboxEvent, OutboxEventType, OutboxTopic } from '@prisma/client';
import type {
  PostOutboxPayload,
  UserOutboxPayload,
} from '../interface/outbox.interface';
import { SEARCH_ENGINE_PORT } from 'src/infrastructure/search/search-engine.port';
import {
  SEARCH_INDEX_POSTS,
  SEARCH_INDEX_USERS,
} from 'src/infrastructure/search/constants/search-index.constants';
import type { SearchEnginePort } from 'src/infrastructure/search/search-engine.port';
import type { OutboxTopicHandler } from './outbox-topic-handler.interface';

@Injectable()
export class SearchOutboxHandler implements OutboxTopicHandler {
  constructor(
    @Inject(SEARCH_ENGINE_PORT)
    private readonly searchEngine: SearchEnginePort,
  ) {}

  supports(topic: OutboxTopic) {
    return topic === OutboxTopic.SEARCH;
  }

  async handle(entry: OutboxEvent) {
    if (entry.eventType === OutboxEventType.SEARCH_USER_UPSERT) {
      const payload = this.assertUserPayload(entry.payload, entry.id);
      await this.searchEngine.indexDocument(
        SEARCH_INDEX_USERS,
        this.requireAggregateId(entry.aggregateId, entry.id),
        payload,
      );
      return;
    }

    if (entry.eventType === OutboxEventType.SEARCH_USER_DELETE) {
      await this.searchEngine.deleteDocument(
        SEARCH_INDEX_USERS,
        this.requireAggregateId(entry.aggregateId, entry.id),
      );
      return;
    }

    if (entry.eventType === OutboxEventType.SEARCH_POST_UPSERT) {
      const payload = this.assertPostPayload(entry.payload, entry.id);
      await this.searchEngine.indexDocument(
        SEARCH_INDEX_POSTS,
        this.requireAggregateId(entry.aggregateId, entry.id),
        payload,
      );
      return;
    }

    if (entry.eventType === OutboxEventType.SEARCH_POST_DELETE) {
      await this.searchEngine.deleteDocument(
        SEARCH_INDEX_POSTS,
        this.requireAggregateId(entry.aggregateId, entry.id),
      );
      return;
    }

    throw new Error(`Unsupported search outbox event type: ${entry.eventType}`);
  }

  private requireAggregateId(aggregateId: string | null, eventId: string) {
    if (!aggregateId) {
      throw new Error(`Missing aggregateId in outbox event ${eventId}`);
    }

    return aggregateId;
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
}
