import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Message, MessageType } from '@prisma/client';
import { DatabaseService } from 'src/database/database.service';
import { MyLoggerService } from 'src/my-logger/my-logger.service';
import { SnowflakeService } from 'src/common/snowflake/snowflake.service';
import {
  DEFAULT_MEDIA_MESSAGE_TYPE,
  DEFAULT_TEXT_MESSAGE_TYPE,
} from './constants/message-type.constants';
import { CreateMesssageDto } from './dto/create-messsage.dto';
import { ListConversationMesssagesQueryDto } from './dto/list-conversation-messsages-query.dto';
import { UpdateMesssageDto } from './dto/update-messsage.dto';

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;

@Injectable()
export class MesssagesService {
  constructor(
    private readonly database: DatabaseService,
    private readonly logger: MyLoggerService,
    private readonly snowflake: SnowflakeService,
  ) {
    this.logger.setContext(MesssagesService.name);
  }

  async create(
    conversationId: string,
    userId: string,
    createMesssageDto: CreateMesssageDto,
  ): Promise<Message> {
    const id = this.snowflake.generate().toString();
    this.logger.log(
      `Creating message ${id} in conversation ${conversationId} by user ${userId}`,
    );

    await this.assertParticipant(conversationId, userId);
    await this.assertReplyTarget(createMesssageDto.replyToId, conversationId);

    const payload = this.prepareMessagePayload(
      createMesssageDto.content,
      createMesssageDto.mediaUrls,
      createMesssageDto.messageType,
    );

    return this.database.$transaction(async (tx) => {
      const message = await tx.message.create({
        data: {
          id,
          conversationId,
          senderId: userId,
          content: payload.content,
          mediaUrls: payload.mediaUrls,
          messageType: payload.messageType,
          replyToId: createMesssageDto.replyToId,
        },
      });

      await tx.conversation.update({
        where: { id: conversationId },
        data: { updatedAt: new Date() },
      });

      return message;
    });
  }

  async findConversationMessages(
    conversationId: string,
    userId: string,
    query: ListConversationMesssagesQueryDto,
  ) {
    this.logger.log(
      `Listing messages in conversation ${conversationId} for user ${userId}`,
    );

    await this.assertParticipant(conversationId, userId);
    await this.assertValidCursor(query.cursor, conversationId);

    const take =
      query.limit === undefined
        ? DEFAULT_PAGE_SIZE
        : Math.min(MAX_PAGE_SIZE, Math.max(1, query.limit));

    return this.database.message.findMany({
      where: { conversationId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take,
      cursor: query.cursor ? { id: query.cursor } : undefined,
      skip: query.cursor ? 1 : undefined,
    });
  }

  async findOne(id: string, userId: string) {
    this.logger.log(`Finding message ${id} for user ${userId}`);
    const message = await this.database.message.findUnique({
      where: { id },
    });
    if (!message) {
      this.logger.warn(`Message not found: ${id}`);
      throw new NotFoundException('Message not found');
    }

    await this.assertParticipant(message.conversationId, userId);
    return message;
  }

  async update(
    id: string,
    userId: string,
    updateMesssageDto: UpdateMesssageDto,
  ): Promise<Message> {
    this.logger.log(`Updating message ${id} by user ${userId}`);

    const existingMessage = await this.database.message.findUnique({
      where: { id },
    });
    if (!existingMessage) {
      this.logger.warn(`Message not found: ${id}`);
      throw new NotFoundException('Message not found');
    }

    await this.assertParticipant(existingMessage.conversationId, userId);

    if (existingMessage.senderId !== userId) {
      throw new ForbiddenException('You can only edit your own messages');
    }

    if (existingMessage.isDeleted) {
      throw new BadRequestException('Deleted messages cannot be edited');
    }

    if (!this.hasPatchData(updateMesssageDto)) {
      throw new BadRequestException('No fields provided for update');
    }

    const nextReplyToId =
      updateMesssageDto.replyToId === undefined
        ? existingMessage.replyToId
        : updateMesssageDto.replyToId;

    await this.assertReplyTarget(
      nextReplyToId,
      existingMessage.conversationId,
      existingMessage.id,
    );

    const nextContent =
      updateMesssageDto.content === undefined
        ? existingMessage.content
        : updateMesssageDto.content;
    const nextMediaUrls =
      updateMesssageDto.mediaUrls === undefined
        ? existingMessage.mediaUrls
        : updateMesssageDto.mediaUrls;
    const nextMessageType =
      updateMesssageDto.messageType ?? existingMessage.messageType;

    const payload = this.prepareMessagePayload(
      nextContent,
      nextMediaUrls,
      nextMessageType,
    );

    const shouldMarkEdited =
      payload.content !== existingMessage.content ||
      !this.areStringArraysEqual(
        payload.mediaUrls,
        existingMessage.mediaUrls,
      ) ||
      payload.messageType !== existingMessage.messageType ||
      nextReplyToId !== existingMessage.replyToId;

    return this.database.message.update({
      where: { id },
      data: {
        content: payload.content,
        mediaUrls: payload.mediaUrls,
        messageType: payload.messageType,
        replyToId: nextReplyToId,
        isEdited: shouldMarkEdited ? true : existingMessage.isEdited,
      },
    });
  }

  async remove(id: string, userId: string): Promise<Message> {
    this.logger.log(`Removing message ${id} by user ${userId}`);

    const existingMessage = await this.database.message.findUnique({
      where: { id },
    });
    if (!existingMessage) {
      this.logger.warn(`Message not found: ${id}`);
      throw new NotFoundException('Message not found');
    }

    await this.assertParticipant(existingMessage.conversationId, userId);

    if (existingMessage.senderId !== userId) {
      throw new ForbiddenException('You can only delete your own messages');
    }

    if (existingMessage.isDeleted) {
      return existingMessage;
    }

    const [message] = await this.database.$transaction([
      this.database.message.update({
        where: { id },
        data: {
          content: null,
          mediaUrls: [],
          isDeleted: true,
          isEdited: false,
          messageType: DEFAULT_TEXT_MESSAGE_TYPE,
          replyToId: null,
        },
      }),
      this.database.conversation.update({
        where: { id: existingMessage.conversationId },
        data: { updatedAt: new Date() },
      }),
    ]);

    return message;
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

  private async assertReplyTarget(
    replyToId: string | null | undefined,
    conversationId: string,
    messageId?: string,
  ) {
    if (replyToId === undefined || replyToId === null) {
      return;
    }

    if (messageId && replyToId === messageId) {
      throw new BadRequestException('A message cannot reply to itself');
    }

    const replyMessage = await this.database.message.findUnique({
      where: { id: replyToId },
      select: { conversationId: true, isDeleted: true },
    });

    if (!replyMessage) {
      throw new NotFoundException('Reply target message not found');
    }

    if (replyMessage.conversationId !== conversationId) {
      throw new BadRequestException(
        'Reply target belongs to a different conversation',
      );
    }

    if (replyMessage.isDeleted) {
      throw new BadRequestException('Reply target message is deleted');
    }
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

  private hasPatchData(updateMesssageDto: UpdateMesssageDto) {
    return (
      updateMesssageDto.content !== undefined ||
      updateMesssageDto.mediaUrls !== undefined ||
      updateMesssageDto.messageType !== undefined ||
      updateMesssageDto.replyToId !== undefined
    );
  }

  private prepareMessagePayload(
    content: string | null | undefined,
    mediaUrls: string[] | undefined,
    messageType: MessageType | undefined,
  ) {
    const normalizedContent =
      content === null || content === undefined ? null : content.trim();
    const normalizedMediaUrls = mediaUrls ?? [];

    const hasContent = Boolean(normalizedContent);
    const hasMedia = normalizedMediaUrls.length > 0;

    if (!hasContent && !hasMedia) {
      throw new BadRequestException(
        'Message must contain text content or at least one media item',
      );
    }

    return {
      content: hasContent ? normalizedContent : null,
      mediaUrls: normalizedMediaUrls,
      messageType:
        messageType ??
        (hasMedia ? DEFAULT_MEDIA_MESSAGE_TYPE : DEFAULT_TEXT_MESSAGE_TYPE),
    };
  }

  private areStringArraysEqual(left: string[], right: string[]) {
    if (left.length !== right.length) {
      return false;
    }

    return left.every((value, index) => value === right[index]);
  }
}
