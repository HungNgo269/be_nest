import { Injectable } from '@nestjs/common';
import { MyLoggerService } from 'src/my-logger/my-logger.service';
import { MessagesCommandService } from './messages.command.service';
import { MessagesQueryService } from './messages.query.service';
import { CreateMessageDto } from './dto/create-message.dto';
import { ListConversationMessagesQueryDto } from './dto/list-conversation-messages-query.dto';
import { UpdateMessageDto } from './dto/update-message.dto';

@Injectable()
export class MessagesService {
  constructor(
    private readonly messagesQueryService: MessagesQueryService,
    private readonly messagesCommandService: MessagesCommandService,
    private readonly logger: MyLoggerService,
  ) {
    this.logger.setContext(MessagesService.name);
  }

  create(
    conversationId: string,
    userId: string,
    createMessageDto: CreateMessageDto,
  ) {
    this.logger.log(`Creating message in conversation ${conversationId}`);
    return this.messagesCommandService.create(
      conversationId,
      userId,
      createMessageDto,
    );
  }

  findConversationMessages(
    conversationId: string,
    userId: string,
    query: ListConversationMessagesQueryDto,
  ) {
    this.logger.log(`Finding messages in conversation ${conversationId}`);
    return this.messagesQueryService.findConversationMessages(
      conversationId,
      userId,
      query,
    );
  }

  findOne(id: string, userId: string) {
    this.logger.log(`Finding message ${id}`);
    return this.messagesQueryService.findOne(id, userId);
  }

  update(id: string, userId: string, updateMessageDto: UpdateMessageDto) {
    this.logger.log(`Updating message ${id}`);
    return this.messagesCommandService.update(id, userId, updateMessageDto);
  }

  remove(id: string, userId: string) {
    this.logger.log(`Removing message ${id}`);
    return this.messagesCommandService.remove(id, userId);
  }
}
