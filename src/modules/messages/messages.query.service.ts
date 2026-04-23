import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CACHE_TTL_SECONDS } from 'src/infrastructure/cache/cache.constants';
import { CacheService } from 'src/infrastructure/cache/cache.service';
import { DatabaseService } from 'src/database/database.service';
import { BackendCacheService } from '../cache/backend-cache.service';
import { ConversationAccessService } from '../conversations/conversation-access.service';
import { ListConversationMessagesQueryDto } from './dto/list-conversation-messages-query.dto';

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;

@Injectable()
export class MessagesQueryService {
  constructor(
    private readonly database: DatabaseService,
    private readonly cache: CacheService,
    private readonly backendCache: BackendCacheService,
    private readonly conversationAccessService: ConversationAccessService,
  ) {}

  async findConversationMessages(
    conversationId: string,
    userId: string,
    query: ListConversationMessagesQueryDto,
  ) {
    await this.conversationAccessService.assertParticipant(conversationId, userId);
    await this.assertValidCursor(query.cursor, conversationId);

    const take =
      query.limit === undefined
        ? DEFAULT_PAGE_SIZE
        : Math.min(MAX_PAGE_SIZE, Math.max(1, query.limit));

    return this.cache.getOrLoad({
      key: this.cache.createKey('messages:list', {
        conversationId,
        limit: take,
        cursor: query.cursor ?? null,
      }),
      ttlSeconds: CACHE_TTL_SECONDS.posts,
      namespaces: [
        this.backendCache.getConversationMessagesNamespace(conversationId),
      ],
      metricName: 'messages:list',
      loader: () =>
        this.database.message.findMany({
          where: { conversationId },
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          take,
          cursor: query.cursor ? { id: query.cursor } : undefined,
          skip: query.cursor ? 1 : undefined,
        }),
    });
  }

  async findOne(id: string, userId: string) {
    const message = await this.cache.getOrLoad({
      key: this.cache.createKey('messages:detail', { id }),
      ttlSeconds: CACHE_TTL_SECONDS.posts,
      namespaces: [this.backendCache.getMessageDetailNamespace(id)],
      metricName: 'messages:detail',
      loader: () =>
        this.database.message.findUnique({
          where: { id },
        }),
    });

    if (!message) {
      throw new NotFoundException('Message not found');
    }

    await this.conversationAccessService.assertParticipant(
      message.conversationId,
      userId,
    );
    return message;
  }

  private async assertValidCursor(
    cursor: string | undefined,
    conversationId: string,
  ) {
    if (!cursor) {
      return;
    }

    const cursorMessage = await this.database.message.findUnique({
      where: { id: cursor },
      select: { conversationId: true },
    });

    if (!cursorMessage) {
      throw new NotFoundException('Cursor message not found');
    }

    if (cursorMessage.conversationId !== conversationId) {
      throw new BadRequestException(
        'Cursor message belongs to a different conversation',
      );
    }
  }
}
