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
import { Authenticated } from 'src/common/decorators/authenticated.decorator';
import { ConversationsService } from './conversations.service';
import { AddParticipantsDto } from './dto/add-participants.dto';
import {
  ConversationDetailResponseDto,
  ConversationListItemResponseDto,
  ConversationParticipantReadStateResponseDto,
  LeaveConversationResponseDto,
} from './dto/conversation-response.dto';
import { CreateConversationDto } from './dto/create-conversation.dto';
import { ListConversationsQueryDto } from './dto/list-conversations-query.dto';
import { MarkConversationReadDto } from './dto/mark-conversation-read.dto';
import { UpdateConversationDto } from './dto/update-conversation.dto';
import type { ConversationsAuthenticatedRequest } from './interface/request.interface';
import { NonEmptyParamPipe } from './pipes/non-empty-param.pipe';

@ApiTags('Conversations')
@Authenticated()
@SkipThrottle()
@Controller('conversations')
export class ConversationsController {
  constructor(private readonly conversationsService: ConversationsService) {}

  @ApiOperation({ summary: 'Create a new conversation' })
  @ApiResponse({
    status: 201,
    description: 'Conversation created',
    type: ConversationDetailResponseDto,
  })
  @Post()
  create(
    @Body() createConversationDto: CreateConversationDto,
    @Req() req: ConversationsAuthenticatedRequest,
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
  @ApiResponse({
    status: 200,
    description: 'Conversations returned',
    type: [ConversationListItemResponseDto],
  })
  @Get()
  findAll(
    @Query() query: ListConversationsQueryDto,
    @Req() req: ConversationsAuthenticatedRequest,
  ) {
    return this.conversationsService.findAll(req.user.id, query);
  }

  @ApiOperation({ summary: 'Get a conversation by id' })
  @ApiParam({ name: 'id', description: 'Conversation ID' })
  @ApiResponse({
    status: 200,
    description: 'Conversation returned',
    type: ConversationDetailResponseDto,
  })
  @Get(':id')
  findOne(
    @Param('id', NonEmptyParamPipe) id: string,
    @Req() req: ConversationsAuthenticatedRequest,
  ) {
    return this.conversationsService.findOne(id, req.user.id);
  }

  @ApiOperation({ summary: 'Update group conversation metadata' })
  @ApiParam({ name: 'id', description: 'Conversation ID' })
  @ApiResponse({
    status: 200,
    description: 'Conversation updated',
    type: ConversationDetailResponseDto,
  })
  @Patch(':id')
  update(
    @Param('id', NonEmptyParamPipe) id: string,
    @Body() updateConversationDto: UpdateConversationDto,
    @Req() req: ConversationsAuthenticatedRequest,
  ) {
    return this.conversationsService.update(
      id,
      req.user.id,
      updateConversationDto,
    );
  }

  @ApiOperation({ summary: 'Mark conversation as read' })
  @ApiParam({ name: 'id', description: 'Conversation ID' })
  @ApiResponse({
    status: 200,
    description: 'Conversation marked as read',
    type: ConversationParticipantReadStateResponseDto,
  })
  @Post(':id/read')
  markRead(
    @Param('id', NonEmptyParamPipe) id: string,
    @Body() readDto: MarkConversationReadDto,
    @Req() req: ConversationsAuthenticatedRequest,
  ) {
    return this.conversationsService.markRead(id, req.user.id, readDto);
  }

  @ApiOperation({ summary: 'Add participants to a group conversation' })
  @ApiParam({ name: 'id', description: 'Conversation ID' })
  @ApiResponse({
    status: 200,
    description: 'Participants added',
    type: ConversationDetailResponseDto,
  })
  @Post(':id/participants')
  addParticipants(
    @Param('id', NonEmptyParamPipe) id: string,
    @Body() addParticipantsDto: AddParticipantsDto,
    @Req() req: ConversationsAuthenticatedRequest,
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
  @ApiResponse({
    status: 200,
    description: 'Participant removed',
    type: ConversationDetailResponseDto,
  })
  @Delete(':id/participants/:userId')
  removeParticipant(
    @Param('id', NonEmptyParamPipe) id: string,
    @Param('userId', NonEmptyParamPipe) targetUserId: string,
    @Req() req: ConversationsAuthenticatedRequest,
  ) {
    return this.conversationsService.removeParticipant(
      id,
      req.user.id,
      targetUserId,
    );
  }

  @ApiOperation({ summary: 'Leave a conversation' })
  @ApiParam({ name: 'id', description: 'Conversation ID' })
  @ApiResponse({
    status: 200,
    description: 'Conversation left',
    type: LeaveConversationResponseDto,
  })
  @Post(':id/leave')
  leave(
    @Param('id', NonEmptyParamPipe) id: string,
    @Req() req: ConversationsAuthenticatedRequest,
  ) {
    return this.conversationsService.leave(id, req.user.id);
  }
}
