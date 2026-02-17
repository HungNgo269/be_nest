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
import { JwtAuthGuard } from 'src/modules/auth/guards/jwt-auth.guard';
import { ConversationsService } from './conversations.service';
import { AddParticipantsDto } from './dto/add-participants.dto';
import { CreateConversationDto } from './dto/create-conversation.dto';
import { ListConversationsQueryDto } from './dto/list-conversations-query.dto';
import { MarkConversationReadDto } from './dto/mark-conversation-read.dto';
import { UpdateConversationPreferencesDto } from './dto/update-conversation-preferences.dto';
import { UpdateConversationDto } from './dto/update-conversation.dto';

type AuthenticatedRequest = Request & {
  user: {
    id: string;
    email: string;
  };
};

@ApiTags('Conversations')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@SkipThrottle()
@Controller('conversations')
export class ConversationsController {
  constructor(private readonly conversationsService: ConversationsService) {}

  @ApiOperation({ summary: 'Create a new conversation' })
  @ApiResponse({ status: 201, description: 'Conversation created' })
  @Post()
  create(
    @Body(ValidationPipe) createConversationDto: CreateConversationDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.conversationsService.create(req.user.id, createConversationDto);
  }

  @ApiOperation({ summary: 'List conversations for current user' })
  @ApiQuery({
    name: 'limit',
    required: false,
    description: 'Number of conversations to return',
  })
  @ApiQuery({
    name: 'cursor',
    required: false,
    description: 'Conversation id cursor for pagination',
  })
  @ApiQuery({
    name: 'includeArchived',
    required: false,
    description: 'Include archived conversations',
  })
  @ApiResponse({ status: 200, description: 'Conversations returned' })
  @Get()
  findAll(
    @Query(ValidationPipe) query: ListConversationsQueryDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.conversationsService.findAll(req.user.id, query);
  }

  @ApiOperation({ summary: 'Get a conversation by id' })
  @ApiParam({ name: 'id', description: 'Conversation ID' })
  @ApiResponse({ status: 200, description: 'Conversation returned' })
  @Get(':id')
  findOne(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.conversationsService.findOne(id, req.user.id);
  }

  @ApiOperation({ summary: 'Update group conversation metadata' })
  @ApiParam({ name: 'id', description: 'Conversation ID' })
  @ApiResponse({ status: 200, description: 'Conversation updated' })
  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body(ValidationPipe) updateConversationDto: UpdateConversationDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.conversationsService.update(
      id,
      req.user.id,
      updateConversationDto,
    );
  }

  @ApiOperation({ summary: 'Update conversation preferences for current user' })
  @ApiParam({ name: 'id', description: 'Conversation ID' })
  @ApiResponse({ status: 200, description: 'Preferences updated' })
  @Patch(':id/preferences')
  updatePreferences(
    @Param('id') id: string,
    @Body(ValidationPipe) updateDto: UpdateConversationPreferencesDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.conversationsService.updatePreferences(
      id,
      req.user.id,
      updateDto,
    );
  }

  @ApiOperation({ summary: 'Mark conversation as read' })
  @ApiParam({ name: 'id', description: 'Conversation ID' })
  @ApiResponse({ status: 200, description: 'Conversation marked as read' })
  @Post(':id/read')
  markRead(
    @Param('id') id: string,
    @Body(ValidationPipe) readDto: MarkConversationReadDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.conversationsService.markRead(id, req.user.id, readDto);
  }

  @ApiOperation({ summary: 'Add participants to a group conversation' })
  @ApiParam({ name: 'id', description: 'Conversation ID' })
  @ApiResponse({ status: 200, description: 'Participants added' })
  @Post(':id/participants')
  addParticipants(
    @Param('id') id: string,
    @Body(ValidationPipe) addParticipantsDto: AddParticipantsDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.conversationsService.addParticipants(
      id,
      req.user.id,
      addParticipantsDto,
    );
  }

  @ApiOperation({ summary: 'Remove a participant from a group conversation' })
  @ApiParam({ name: 'id', description: 'Conversation ID' })
  @ApiParam({ name: 'userId', description: 'User ID to remove' })
  @ApiResponse({ status: 200, description: 'Participant removed' })
  @Delete(':id/participants/:userId')
  removeParticipant(
    @Param('id') id: string,
    @Param('userId') targetUserId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.conversationsService.removeParticipant(
      id,
      req.user.id,
      targetUserId,
    );
  }

  @ApiOperation({ summary: 'Leave a conversation' })
  @ApiParam({ name: 'id', description: 'Conversation ID' })
  @ApiResponse({ status: 200, description: 'Conversation left' })
  @Post(':id/leave')
  leave(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.conversationsService.leave(id, req.user.id);
  }
}
