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
import { CreateMesssageDto } from './dto/create-messsage.dto';
import { ListConversationMesssagesQueryDto } from './dto/list-conversation-messsages-query.dto';
import { UpdateMesssageDto } from './dto/update-messsage.dto';
import { MesssagesService } from './messsages.service';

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
@Controller('messsages')
export class MesssagesController {
  constructor(private readonly messsagesService: MesssagesService) {}

  @ApiOperation({ summary: 'Send a message in a conversation' })
  @ApiParam({ name: 'conversationId', description: 'Conversation ID' })
  @ApiResponse({ status: 201, description: 'Message sent' })
  @Post('conversations/:conversationId')
  create(
    @Param('conversationId') conversationId: string,
    @Body(ValidationPipe) createMesssageDto: CreateMesssageDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.messsagesService.create(
      conversationId,
      req.user.id,
      createMesssageDto,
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
    @Query(ValidationPipe) query: ListConversationMesssagesQueryDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.messsagesService.findConversationMessages(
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
    return this.messsagesService.findOne(id, req.user.id);
  }

  @ApiOperation({ summary: 'Edit your own message' })
  @ApiParam({ name: 'id', description: 'Message ID' })
  @ApiResponse({ status: 200, description: 'Message updated' })
  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body(ValidationPipe) updateMesssageDto: UpdateMesssageDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.messsagesService.update(id, req.user.id, updateMesssageDto);
  }

  @ApiOperation({ summary: 'Delete your own message (soft delete)' })
  @ApiParam({ name: 'id', description: 'Message ID' })
  @ApiResponse({ status: 200, description: 'Message deleted' })
  @Delete(':id')
  remove(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.messsagesService.remove(id, req.user.id);
  }
}
