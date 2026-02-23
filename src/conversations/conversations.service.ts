import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DatabaseService } from 'src/database/database.service';
import { MyLoggerService } from 'src/my-logger/my-logger.service';
import { SnowflakeService } from 'src/common/snowflake/snowflake.service';
import { AddParticipantsDto } from './dto/add-participants.dto';
import { CreateConversationDto } from './dto/create-conversation.dto';
import { ListConversationsQueryDto } from './dto/list-conversations-query.dto';
import { MarkConversationReadDto } from './dto/mark-conversation-read.dto';
import { UpdateConversationPreferencesDto } from './dto/update-conversation-preferences.dto';
import { UpdateConversationDto } from './dto/update-conversation.dto';

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;

@Injectable()
export class ConversationsService {
  constructor(
    private readonly database: DatabaseService,
    private readonly logger: MyLoggerService,
    private readonly snowflake: SnowflakeService,
  ) {
    this.logger.setContext(ConversationsService.name);
  }

  async create(userId: string, createConversationDto: CreateConversationDto) {
    const participantIds = this.normalizeParticipantIds(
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
    await this.assertUsersExist(allUserIds);

    if (!isGroup) {
      const existing = await this.findDirectConversation(allUserIds);
      if (existing) {
        return existing;
      }
    }

    const conversationId = this.snowflake.generate().toString();
    this.logger.log(
      `Creating conversation ${conversationId} for user ${userId}`,
    );

    const participantCreates = allUserIds.map((id) => ({
      id: this.snowflake.generate().toString(),
      userId: id,
    }));

    return this.database.conversation.create({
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
            isMuted: true,
            isArchived: true,
            joinedAt: true,
            leftAt: true,
          },
        },
      },
    });
  }

  async findAll(userId: string, query: ListConversationsQueryDto) {
    const take =
      query.limit === undefined
        ? DEFAULT_PAGE_SIZE
        : Math.min(MAX_PAGE_SIZE, Math.max(1, query.limit));

    const includeArchived = query.includeArchived ?? false;

    return this.database.conversation.findMany({
      where: {
        participants: {
          some: {
            userId,
            leftAt: null,
            isArchived: includeArchived ? undefined : false,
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
            isMuted: true,
            isArchived: true,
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
    });
  }

  async findOne(id: string, userId: string) {
    this.logger.log(`Finding conversation ${id} for user ${userId}`);

    await this.assertParticipant(id, userId);

    const conversation = await this.database.conversation.findUnique({
      where: { id },
      include: {
        participants: {
          select: {
            userId: true,
            isMuted: true,
            isArchived: true,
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
    });

    if (!conversation) {
      throw new NotFoundException('Conversation not found');
    }

    return conversation;
  }

  async update(
    id: string,
    userId: string,
    updateConversationDto: UpdateConversationDto,
  ) {
    this.logger.log(`Updating conversation ${id} for user ${userId}`);

    await this.assertParticipant(id, userId);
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

    return this.database.conversation.update({
      where: { id },
      data: {
        name: updateConversationDto.name,
        avatarUrl: updateConversationDto.avatarUrl,
      },
    });
  }

  async updatePreferences(
    id: string,
    userId: string,
    updateDto: UpdateConversationPreferencesDto,
  ) {
    this.logger.log(
      `Updating preferences for conversation ${id} by user ${userId}`,
    );
    await this.assertParticipant(id, userId);

    if (updateDto.isArchived === undefined && updateDto.isMuted === undefined) {
      throw new BadRequestException('No fields provided for update');
    }

    return this.database.conversationParticipant.update({
      where: {
        conversationId_userId: {
          conversationId: id,
          userId,
        },
      },
      data: {
        isArchived: updateDto.isArchived,
        isMuted: updateDto.isMuted,
      },
    });
  }

  async markRead(id: string, userId: string, readDto: MarkConversationReadDto) {
    this.logger.log(`Marking conversation ${id} read by user ${userId}`);
    await this.assertParticipant(id, userId);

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

    return this.database.conversationParticipant.update({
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
  }

  async addParticipants(
    id: string,
    userId: string,
    addParticipantsDto: AddParticipantsDto,
  ) {
    this.logger.log(
      `Adding participants to conversation ${id} by user ${userId}`,
    );

    await this.assertParticipant(id, userId);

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

    const participantIds = this.normalizeParticipantIds(
      addParticipantsDto.participantIds,
    );
    if (participantIds.length === 0) {
      throw new BadRequestException('At least one participant is required');
    }

    await this.assertUsersExist(participantIds);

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

    return this.findOne(id, userId);
  }

  async removeParticipant(id: string, userId: string, targetUserId: string) {
    this.logger.log(
      `Removing participant ${targetUserId} from conversation ${id} by user ${userId}`,
    );

    await this.assertParticipant(id, userId);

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
      return this.findOne(id, userId);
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

    return this.findOne(id, userId);
  }

  async leave(id: string, userId: string) {
    this.logger.log(`User ${userId} leaving conversation ${id}`);
    await this.assertParticipant(id, userId);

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

    return { success: true };
  }

  private normalizeParticipantIds(
    participantIds: string[] | undefined,
    excludeUserId?: string,
  ) {
    if (!participantIds) {
      return [];
    }

    const normalized = participantIds
      .map((id) => id.trim())
      .filter((id) => id.length > 0);

    const unique = Array.from(new Set(normalized));

    return excludeUserId ? unique.filter((id) => id !== excludeUserId) : unique;
  }

  private async assertUsersExist(userIds: string[]) {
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

  private async findDirectConversation(userIds: string[]) {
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
        if (candidate.participants.length !== userIds.length) {
          return false;
        }

        const ids = candidate.participants.map(
          (participant) => participant.userId,
        );
        return userIds.every((id) => ids.includes(id));
      }) ?? null
    );
  }

  private async assertParticipant(conversationId: string, userId: string) {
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
}
