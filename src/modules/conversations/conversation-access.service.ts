import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DatabaseService } from 'src/database/database.service';
import {
  hasExactParticipantSet,
  normalizeParticipantIds,
} from './helpers/participant-ids.helper';

@Injectable()
export class ConversationAccessService {
  constructor(private readonly database: DatabaseService) {}

  normalizeParticipantIds = normalizeParticipantIds;

  async assertParticipant(conversationId: string, userId: string) {
    const participant = await this.database.conversationParticipant.findUnique({
      where: {
        conversationId_userId: {
          conversationId,
          userId,
        },
      },
      select: { leftAt: true },
    });

    if (!participant) {
      const conversation = await this.database.conversation.findUnique({
        where: { id: conversationId },
        select: { id: true },
      });

      if (!conversation) {
        throw new NotFoundException('Conversation not found');
      }

      throw new ForbiddenException(
        'You are not a participant of this conversation',
      );
    }

    if (participant.leftAt) {
      throw new ForbiddenException(
        'You are no longer a participant of this conversation',
      );
    }
  }

  async getActiveParticipantIds(conversationId: string) {
    const participants = await this.database.conversationParticipant.findMany({
      where: {
        conversationId,
        leftAt: null,
      },
      select: { userId: true },
    });

    return participants.map((participant) => participant.userId);
  }

  async assertUsersExist(userIds: string[]) {
    if (userIds.length === 0) {
      return;
    }

    const existingUsers = await this.database.user.findMany({
      where: { id: { in: userIds } },
      select: { id: true },
    });

    const existingIds = new Set(existingUsers.map((user) => user.id));
    const missingIds = userIds.filter((id) => !existingIds.has(id));

    if (missingIds.length > 0) {
      throw new NotFoundException(`Users not found: ${missingIds.join(', ')}`);
    }
  }

  async findDirectConversation(userIds: string[]) {
    const candidates = await this.database.conversation.findMany({
      where: {
        isGroup: false,
        participants: {
          every: { userId: { in: userIds } },
          some: { userId: userIds[0] },
        },
      },
      include: {
        participants: { select: { userId: true } },
      },
    });

    return (
      candidates.find((candidate) => {
        const ids = candidate.participants.map(
          (participant) => participant.userId,
        );
        return hasExactParticipantSet(ids, userIds);
      }) ?? null
    );
  }
}
