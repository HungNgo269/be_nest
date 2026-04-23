import { Injectable } from '@nestjs/common';
import { MyLoggerService } from 'src/my-logger/my-logger.service';
import { ConversationsCommandService } from './conversations.command.service';
import { ConversationsQueryService } from './conversations.query.service';
import { AddParticipantsDto } from './dto/add-participants.dto';
import { CreateConversationDto } from './dto/create-conversation.dto';
import { ListConversationsQueryDto } from './dto/list-conversations-query.dto';
import { MarkConversationReadDto } from './dto/mark-conversation-read.dto';
import { UpdateConversationDto } from './dto/update-conversation.dto';

@Injectable()
export class ConversationsService {
  constructor(
    private readonly conversationsQueryService: ConversationsQueryService,
    private readonly conversationsCommandService: ConversationsCommandService,
    private readonly logger: MyLoggerService,
  ) {
    this.logger.setContext(ConversationsService.name);
  }

  create(userId: string, createConversationDto: CreateConversationDto) {
    this.logger.log(`Creating conversation for ${userId}`);
    return this.conversationsCommandService.create(userId, createConversationDto);
  }

  findAll(userId: string, query: ListConversationsQueryDto) {
    this.logger.log(`Finding conversations for ${userId}`);
    return this.conversationsQueryService.findAll(userId, query);
  }

  findOne(id: string, userId: string) {
    this.logger.log(`Finding conversation ${id}`);
    return this.conversationsQueryService.findOne(id, userId);
  }

  update(id: string, userId: string, updateConversationDto: UpdateConversationDto) {
    this.logger.log(`Updating conversation ${id}`);
    return this.conversationsCommandService.update(id, userId, updateConversationDto);
  }

  markRead(id: string, userId: string, readDto: MarkConversationReadDto) {
    this.logger.log(`Marking conversation ${id} as read`);
    return this.conversationsCommandService.markRead(id, userId, readDto);
  }

  async addParticipants(
    id: string,
    userId: string,
    addParticipantsDto: AddParticipantsDto,
  ) {
    this.logger.log(`Adding participants to conversation ${id}`);
    await this.conversationsCommandService.addParticipants(
      id,
      userId,
      addParticipantsDto,
    );
    return this.conversationsQueryService.findOne(id, userId);
  }

  async removeParticipant(id: string, userId: string, targetUserId: string) {
    this.logger.log(`Removing participant ${targetUserId} from conversation ${id}`);
    await this.conversationsCommandService.removeParticipant(
      id,
      userId,
      targetUserId,
    );
    return this.conversationsQueryService.findOne(id, userId);
  }

  async leave(id: string, userId: string) {
    this.logger.log(`Leaving conversation ${id}`);
    await this.conversationsCommandService.leave(id, userId);
    return { success: true };
  }
}
