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
  UseGuards,
  ValidationPipe,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import type { Request } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CreateMessageDto } from './dto/create-message.dto';
import { ListConversationMessagesQueryDto } from './dto/list-conversation-messages-query.dto';
import { UpdateMessageDto } from './dto/update-message.dto';
import { MessagesService } from './messages.service';
import { IsOwnerGuard } from 'src/common/guards/is-owner.guard';
import { CheckOwnership } from 'src/common/decorators/check-ownership.decorator';

type AuthenticatedRequest = Request & {
  user: {
    id: string;
    email: string;
  };
};

@ApiTags('Messages')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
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
    @Body(ValidationPipe) createMessageDto: CreateMessageDto,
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
    @Query(ValidationPipe) query: ListConversationMessagesQueryDto,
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
  @UseGuards(IsOwnerGuard)
  @CheckOwnership('message', 'senderId')
  @ApiParam({ name: 'id', description: 'Message ID' })
  @ApiResponse({ status: 200, description: 'Message updated' })
  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body(ValidationPipe) updateMessageDto: UpdateMessageDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.MessagesService.update(id, req.user.id, updateMessageDto);
  }

  @ApiOperation({ summary: 'Delete your own message (soft delete)' })
  @UseGuards(IsOwnerGuard)
  @CheckOwnership('message', 'senderId')
  @ApiParam({ name: 'id', description: 'Message ID' })
  @ApiResponse({ status: 200, description: 'Message deleted' })
  @Delete(':id')
  remove(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.MessagesService.remove(id, req.user.id);
  }
}
