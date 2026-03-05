import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import {
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import type { Request } from 'express';
import { CreateMessageDto } from './dto/create-message.dto';
import { ListConversationMessagesQueryDto } from './dto/list-conversation-messages-query.dto';
import { UpdateMessageDto } from './dto/update-message.dto';
import { MessagesService } from './messages.service';
import { Authenticated } from 'src/common/decorators/authenticated.decorator';
import { OwnerProtected } from 'src/common/decorators/owner-protected.decorator';

type AuthenticatedRequest = Request & {
  user: {
    id: string;
    email: string;
  };
};

@ApiTags('Messages')
@Authenticated()
@SkipThrottle()
@Controller('Messages')
export class MessagesController {
  constructor(private readonly MessagesService: MessagesService) {}

  @ApiOperation({ summary: 'Send a message in a conversation' })
  @ApiParam({ name: 'conversationId', description: 'Conversation ID' })
  @ApiResponse({ status: 201, description: 'Message sent' })
  @Post('conversations/:conversationId')
  create(
    @Param('conversationId') conversationId: string,
    @Body() createMessageDto: CreateMessageDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.MessagesService.create(
      conversationId,
      req.user.id,
      createMessageDto,
    );
  }

  @ApiOperation({ summary: 'List messages in a conversation' })
  @ApiParam({ name: 'conversationId', description: 'Conversation ID' })
  @ApiQuery({
    name: 'limit',
    required: false,
    description: 'Number of messages to return',
  })
  @ApiQuery({
    name: 'cursor',
    required: false,
    description: 'Cursor message id for pagination',
  })
  @ApiResponse({ status: 200, description: 'Messages returned' })
  @Get('conversations/:conversationId')
  findConversationMessages(
    @Param('conversationId') conversationId: string,
    @Query() query: ListConversationMessagesQueryDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.MessagesService.findConversationMessages(
      conversationId,
      req.user.id,
      query,
    );
  }

  @ApiOperation({ summary: 'Get message by id' })
  @ApiParam({ name: 'id', description: 'Message ID' })
  @ApiResponse({ status: 200, description: 'Message returned' })
  @Get(':id')
  findOne(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.MessagesService.findOne(id, req.user.id);
  }

  @ApiOperation({ summary: 'Edit your own message' })
  @OwnerProtected('message', 'senderId')
  @ApiParam({ name: 'id', description: 'Message ID' })
  @ApiResponse({ status: 200, description: 'Message updated' })
  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() updateMessageDto: UpdateMessageDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.MessagesService.update(id, req.user.id, updateMessageDto);
  }

  @ApiOperation({ summary: 'Delete your own message (soft delete)' })
  @OwnerProtected('message', 'senderId')
  @ApiParam({ name: 'id', description: 'Message ID' })
  @ApiResponse({ status: 200, description: 'Message deleted' })
  @Delete(':id')
  remove(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.MessagesService.remove(id, req.user.id);
  }
}
