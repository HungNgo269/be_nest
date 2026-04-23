import { Injectable } from '@nestjs/common';
import { BackendCacheService } from '../cache/backend-cache.service';
import { ConversationAccessService } from './conversation-access.service';

@Injectable()
export class ConversationCacheService {
  constructor(
    private readonly conversationAccessService: ConversationAccessService,
    private readonly backendCache: BackendCacheService,
  ) {}

  async invalidateConversationReadModels(
    conversationId: string,
    extraUserIds: Iterable<string> = [],
  ) {
    const participantIds =
      await this.conversationAccessService.getActiveParticipantIds(
        conversationId,
      );

    await this.backendCache.invalidateConversationDetail(conversationId);
    await this.backendCache.invalidateConversationLists([
      ...participantIds,
      ...extraUserIds,
    ]);
  }

  async invalidateMessageReadModels(conversationId: string, messageId?: string) {
    const participantIds =
      await this.conversationAccessService.getActiveParticipantIds(
        conversationId,
      );

    if (messageId) {
      await this.backendCache.invalidateMessageDetail(messageId);
    }

    await this.backendCache.invalidateConversationMessages(conversationId);
    await this.backendCache.invalidateConversationDetail(conversationId);
    await this.backendCache.invalidateConversationLists(participantIds);
  }
}
