import { Injectable, NotFoundException } from '@nestjs/common';
import { CACHE_TTL_SECONDS } from 'src/infrastructure/cache/cache.constants';
import { CacheService } from 'src/infrastructure/cache/cache.service';
import { DatabaseService } from 'src/database/database.service';
import { BackendCacheService } from '../cache/backend-cache.service';
import { ConversationAccessService } from './conversation-access.service';
import { ListConversationsQueryDto } from './dto/list-conversations-query.dto';
import {
  DEFAULT_CONVERSATION_PAGE_SIZE,
  MAX_CONVERSATION_PAGE_SIZE,
} from './constants/conversation.constants';

@Injectable()
export class ConversationsQueryService {
  constructor(
    private readonly database: DatabaseService,
    private readonly cache: CacheService,
    private readonly backendCache: BackendCacheService,
    private readonly conversationAccessService: ConversationAccessService,
  ) {}

  async findAll(userId: string, query: ListConversationsQueryDto) {
    const take =
      query.limit === undefined
        ? DEFAULT_CONVERSATION_PAGE_SIZE
        : Math.min(MAX_CONVERSATION_PAGE_SIZE, Math.max(1, query.limit));

    return this.cache.getOrLoad({
      key: this.cache.createKey('conversations:list', {
        userId,
        limit: take,
        cursor: query.cursor ?? null,
        includeArchived: query.includeArchived ?? null,
      }),
      ttlSeconds: CACHE_TTL_SECONDS.userProfiles,
      namespaces: [this.backendCache.getConversationListNamespace(userId)],
      metricName: 'conversations:list',
      loader: () =>
        this.database.conversation.findMany({
          where: {
            participants: {
              some: {
                userId,
                leftAt: null,
              },
            },
          },
          orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
          take,
          cursor: query.cursor ? { id: query.cursor } : undefined,
          skip: query.cursor ? 1 : undefined,
          include: {
            participants: {
              select: {
                userId: true,
                lastReadAt: true,
                lastReadMessageId: true,
                joinedAt: true,
                leftAt: true,
              },
            },
            messages: {
              orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
              take: 1,
            },
          },
        }),
    });
  }

  async findOne(id: string, userId: string) {
    await this.conversationAccessService.assertParticipant(id, userId);

    const conversation = await this.cache.getOrLoad({
      key: this.cache.createKey('conversations:detail', { id }),
      ttlSeconds: CACHE_TTL_SECONDS.userProfiles,
      namespaces: [this.backendCache.getConversationDetailNamespace(id)],
      metricName: 'conversations:detail',
      loader: () =>
        this.database.conversation.findUnique({
          where: { id },
          include: {
            participants: {
              select: {
                userId: true,
                lastReadAt: true,
                lastReadMessageId: true,
                joinedAt: true,
                leftAt: true,
              },
            },
            messages: {
              orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
              take: 1,
            },
          },
        }),
    });

    if (!conversation) {
      throw new NotFoundException('Conversation not found');
    }

    return conversation;
  }
}
