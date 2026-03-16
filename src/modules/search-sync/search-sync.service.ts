import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  PostOutboxPayload,
  PostSearchDocument,
  SearchEntityType,
  SearchOperationType,
  UserOutboxPayload,
  UserSearchDocument,
} from './search-sync.types';

type SearchOutboxWriter = {
  searchOutbox: Pick<Prisma.TransactionClient['searchOutbox'], 'create'>;
};

@Injectable()
export class SearchSyncService {
  async enqueueUserUpsert(tx: SearchOutboxWriter, user: UserSearchDocument) {
    const payload: Prisma.InputJsonObject & UserOutboxPayload = {
      id: user.id,
      name: user.name,
      handle: user.handle,
      username: user.handle,
      bio: user.bio ?? null,
    };

    await tx.searchOutbox.create({
      data: {
        entityType: SearchEntityType.USER,
        entityId: user.id,
        operation: SearchOperationType.UPSERT,
        payload,
      },
    });
  }

  async enqueueUserDelete(tx: SearchOutboxWriter, userId: string) {
    await tx.searchOutbox.create({
      data: {
        entityType: SearchEntityType.USER,
        entityId: userId,
        operation: SearchOperationType.DELETE,
      },
    });
  }

  async enqueuePostUpsert(tx: SearchOutboxWriter, post: PostSearchDocument) {
    const timestamp = post.createdAt.toISOString();
    const payload: Prisma.InputJsonObject & PostOutboxPayload = {
      id: post.id,
      content: post.content,
      authorId: post.authorId,
      author_id: post.authorId,
      createdAt: timestamp,
      created_at: timestamp,
    };

    await tx.searchOutbox.create({
      data: {
        entityType: SearchEntityType.POST,
        entityId: post.id,
        operation: SearchOperationType.UPSERT,
        payload,
      },
    });
  }

  async enqueuePostDelete(tx: SearchOutboxWriter, postId: string) {
    await tx.searchOutbox.create({
      data: {
        entityType: SearchEntityType.POST,
        entityId: postId,
        operation: SearchOperationType.DELETE,
      },
    });
  }
}
