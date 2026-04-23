import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { SnowflakeService } from 'src/common/snowflake/snowflake.service';
import { DatabaseService } from 'src/database/database.service';
import { ConversationCacheService } from './conversation-cache.service';
import { ConversationAccessService } from './conversation-access.service';
import { AddParticipantsDto } from './dto/add-participants.dto';
import { CreateConversationDto } from './dto/create-conversation.dto';
import { MarkConversationReadDto } from './dto/mark-conversation-read.dto';
import { UpdateConversationDto } from './dto/update-conversation.dto';

@Injectable()
export class ConversationsCommandService {
  constructor(
    private readonly database: DatabaseService,
    private readonly snowflake: SnowflakeService,
    private readonly conversationAccessService: ConversationAccessService,
    private readonly conversationCacheService: ConversationCacheService,
  ) {}

  async create(userId: string, createConversationDto: CreateConversationDto) {
    const participantIds = this.conversationAccessService.normalizeParticipantIds(
      createConversationDto.participantIds,
      userId,
    );

    if (participantIds.length === 0) {
      throw new BadRequestException('At least one participant is required');
    }

    const isGroup =
      createConversationDto.isGroup ?? participantIds.length + 1 > 2;

    if (!isGroup && participantIds.length !== 1) {
      throw new BadRequestException(
        'Direct conversations require exactly one other participant',
      );
    }

    if (
      !isGroup &&
      (createConversationDto.name || createConversationDto.avatarUrl)
    ) {
      throw new BadRequestException(
        'Direct conversations cannot set name or avatar',
      );
    }

    const allUserIds = [userId, ...participantIds];
    await this.conversationAccessService.assertUsersExist(allUserIds);

    if (!isGroup) {
      const existing =
        await this.conversationAccessService.findDirectConversation(allUserIds);
      if (existing) {
        return existing;
      }
    }

    const conversationId = this.snowflake.generate().toString();
    const participantCreates = allUserIds.map((id) => ({
      id: this.snowflake.generate().toString(),
      userId: id,
    }));

    const conversation = await this.database.conversation.create({
      data: {
        id: conversationId,
        isGroup,
        name: isGroup ? (createConversationDto.name ?? null) : null,
        avatarUrl: isGroup ? (createConversationDto.avatarUrl ?? null) : null,
        participants: {
          create: participantCreates,
        },
      },
      include: {
        participants: {
          select: {
            userId: true,
            joinedAt: true,
            leftAt: true,
          },
        },
      },
    });

    await this.conversationCacheService.invalidateConversationReadModels(
      conversationId,
      allUserIds,
    );
    return conversation;
  }

  async update(
    id: string,
    userId: string,
    updateConversationDto: UpdateConversationDto,
  ) {
    await this.conversationAccessService.assertParticipant(id, userId);
    const conversation = await this.database.conversation.findUnique({
      where: { id },
      select: { isGroup: true },
    });

    if (!conversation) {
      throw new NotFoundException('Conversation not found');
    }

    if (!conversation.isGroup) {
      throw new BadRequestException('Direct conversations cannot be updated');
    }

    if (!updateConversationDto.name && !updateConversationDto.avatarUrl) {
      throw new BadRequestException('No fields provided for update');
    }

    const updated = await this.database.conversation.update({
      where: { id },
      data: {
        name: updateConversationDto.name,
        avatarUrl: updateConversationDto.avatarUrl,
      },
    });

    await this.conversationCacheService.invalidateConversationReadModels(id);
    return updated;
  }

  async markRead(id: string, userId: string, readDto: MarkConversationReadDto) {
    await this.conversationAccessService.assertParticipant(id, userId);

    if (readDto.lastReadMessageId) {
      const message = await this.database.message.findUnique({
        where: { id: readDto.lastReadMessageId },
        select: { conversationId: true },
      });

      if (!message) {
        throw new NotFoundException('Message not found');
      }

      if (message.conversationId !== id) {
        throw new BadRequestException(
          'Message does not belong to conversation',
        );
      }
    }

    const result = await this.database.conversationParticipant.update({
      where: {
        conversationId_userId: {
          conversationId: id,
          userId,
        },
      },
      data: {
        lastReadAt: new Date(),
        lastReadMessageId: readDto.lastReadMessageId,
      },
    });

    await this.conversationCacheService.invalidateConversationReadModels(id);
    return result;
  }

  async addParticipants(
    id: string,
    userId: string,
    addParticipantsDto: AddParticipantsDto,
  ) {
    await this.conversationAccessService.assertParticipant(id, userId);

    const conversation = await this.database.conversation.findUnique({
      where: { id },
      select: { isGroup: true },
    });

    if (!conversation) {
      throw new NotFoundException('Conversation not found');
    }

    if (!conversation.isGroup) {
      throw new BadRequestException(
        'Only group conversations can add participants',
      );
    }

    const participantIds = this.conversationAccessService.normalizeParticipantIds(
      addParticipantsDto.participantIds,
    );
    if (participantIds.length === 0) {
      throw new BadRequestException('At least one participant is required');
    }

    await this.conversationAccessService.assertUsersExist(participantIds);

    const participantCreates = participantIds.map((participantId) => ({
      id: this.snowflake.generate().toString(),
      conversationId: id,
      userId: participantId,
    }));

    await this.database.$transaction([
      this.database.conversationParticipant.updateMany({
        where: {
          conversationId: id,
          userId: { in: participantIds },
          leftAt: { not: null },
        },
        data: { leftAt: null },
      }),
      this.database.conversationParticipant.createMany({
        data: participantCreates,
        skipDuplicates: true,
      }),
      this.database.conversation.update({
        where: { id },
        data: { updatedAt: new Date() },
      }),
    ]);

    await this.conversationCacheService.invalidateConversationReadModels(
      id,
      participantIds,
    );
  }

  async removeParticipant(id: string, userId: string, targetUserId: string) {
    await this.conversationAccessService.assertParticipant(id, userId);

    const conversation = await this.database.conversation.findUnique({
      where: { id },
      select: { isGroup: true },
    });

    if (!conversation) {
      throw new NotFoundException('Conversation not found');
    }

    if (!conversation.isGroup) {
      throw new BadRequestException(
        'Only group conversations can remove participants',
      );
    }

    const existing = await this.database.conversationParticipant.findUnique({
      where: {
        conversationId_userId: {
          conversationId: id,
          userId: targetUserId,
        },
      },
      select: { leftAt: true },
    });

    if (!existing) {
      throw new NotFoundException('Participant not found in conversation');
    }

    if (existing.leftAt) {
      return;
    }

    await this.database.$transaction([
      this.database.conversationParticipant.update({
        where: {
          conversationId_userId: {
            conversationId: id,
            userId: targetUserId,
          },
        },
        data: { leftAt: new Date() },
      }),
      this.database.conversation.update({
        where: { id },
        data: { updatedAt: new Date() },
      }),
    ]);

    await this.conversationCacheService.invalidateConversationReadModels(id, [
      targetUserId,
    ]);
  }

  async leave(id: string, userId: string) {
    await this.conversationAccessService.assertParticipant(id, userId);

    await this.database.$transaction([
      this.database.conversationParticipant.update({
        where: {
          conversationId_userId: {
            conversationId: id,
            userId,
          },
        },
        data: { leftAt: new Date() },
      }),
      this.database.conversation.update({
        where: { id },
        data: { updatedAt: new Date() },
      }),
    ]);

    await this.conversationCacheService.invalidateConversationReadModels(id, [
      userId,
    ]);
  }
}
