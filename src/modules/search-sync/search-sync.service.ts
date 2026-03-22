import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { SearchOutboxEventWriter } from './interface/search-sync.interface';
import {
  OutboxAggregateType,
  OutboxEventType,
  OutboxTopic,
  PostOutboxPayload,
  PostSearchDocument,
  UserOutboxPayload,
  UserSearchDocument,
} from './search-sync.types';

@Injectable()
export class SearchSyncService {
  async enqueueUserUpsert(
    tx: SearchOutboxEventWriter,
    user: UserSearchDocument,
  ) {
    const payload: Prisma.InputJsonObject & UserOutboxPayload = {
      id: user.id,
      name: user.name,
      handle: user.handle,
      username: user.handle,
      bio: user.bio ?? null,
    };

    await tx.outboxEvent.create({
      data: {
        topic: OutboxTopic.SEARCH,
        eventType: OutboxEventType.SEARCH_USER_UPSERT,
        aggregateType: OutboxAggregateType.USER,
        aggregateId: user.id,
        payload,
      },
    });
  }

  async enqueueUserDelete(tx: SearchOutboxEventWriter, userId: string) {
    await tx.outboxEvent.create({
      data: {
        topic: OutboxTopic.SEARCH,
        eventType: OutboxEventType.SEARCH_USER_DELETE,
        aggregateType: OutboxAggregateType.USER,
        aggregateId: userId,
      },
    });
  }

  async enqueuePostUpsert(
    tx: SearchOutboxEventWriter,
    post: PostSearchDocument,
  ) {
    const timestamp = post.createdAt.toISOString();
    const payload: Prisma.InputJsonObject & PostOutboxPayload = {
      id: post.id,
      content: post.content,
      authorId: post.authorId,
      author_id: post.authorId,
      createdAt: timestamp,
      created_at: timestamp,
    };

    await tx.outboxEvent.create({
      data: {
        topic: OutboxTopic.SEARCH,
        eventType: OutboxEventType.SEARCH_POST_UPSERT,
        aggregateType: OutboxAggregateType.POST,
        aggregateId: post.id,
        payload,
      },
    });
  }

  async enqueuePostDelete(tx: SearchOutboxEventWriter, postId: string) {
    await tx.outboxEvent.create({
      data: {
        topic: OutboxTopic.SEARCH,
        eventType: OutboxEventType.SEARCH_POST_DELETE,
        aggregateType: OutboxAggregateType.POST,
        aggregateId: postId,
      },
    });
  }
}
