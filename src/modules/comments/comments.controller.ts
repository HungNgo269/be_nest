import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  ValidationPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiQuery, ApiParam } from '@nestjs/swagger';
import { CommentsService } from './comments.service';
import { CreateCommentDto } from './dto/create-comment.dto';
import { UpdateCommentDto } from './dto/update-comment.dto';
import { SkipThrottle, Throttle } from '@nestjs/throttler';
import { MyLoggerService } from 'src/my-logger/my-logger.service';

@ApiTags('Comments')
@SkipThrottle()
@Controller('comments')
export class CommentsController {
  constructor(
    private readonly commentsService: CommentsService,
    private readonly logger: MyLoggerService,
  ) {
    this.logger.setContext(CommentsController.name);
  }

  @SkipThrottle({ default: false })
  @ApiOperation({ summary: 'Get all comments' })
  @ApiQuery({ name: 'postId', required: false })
  @ApiQuery({ name: 'authorId', required: false })
  @ApiQuery({
    name: 'parentId',
    required: false,
    description: 'Filter by parent comment ID (replies)',
  })
  @ApiQuery({
    name: 'includeReplies',
    required: false,
    description: 'Include direct replies (one level)',
  })
  @ApiResponse({ status: 200, description: 'Return all comments' })
  @Get()
  findAll(
    @Query('postId') postId?: string,
    @Query('authorId') authorId?: string,
    @Query('parentId') parentId?: string,
    @Query('includeReplies') includeReplies?: string,
  ) {
    const withReplies = includeReplies === 'true' || includeReplies === '1';
    const parts = [
      postId ? `postId=${postId}` : null,
      authorId ? `authorId=${authorId}` : null,
      parentId ? `parentId=${parentId}` : null,
      withReplies ? 'includeReplies=true' : null,
    ].filter(Boolean);
    const query = parts.length ? `?${parts.join('&')}` : '';
    this.logger.log(`GET /comments${query}`);

    return this.commentsService.findAll(
      postId,
      authorId,
      parentId,
      withReplies,
    );
  }

  @Throttle({ short: { ttl: 1000, limit: 3 } })
  @ApiOperation({ summary: 'Get comment by id' })
  @ApiResponse({ status: 200, description: 'Return comment by id' })
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.commentsService.findOne(id);
  }

  @ApiOperation({ summary: 'Create comment' })
  @ApiResponse({ status: 201, description: 'Comment created' })
  @Post()
  create(@Body(ValidationPipe) createCommentDto: CreateCommentDto) {
    return this.commentsService.create(createCommentDto);
  }

  @ApiOperation({ summary: 'Update comment' })
  @ApiResponse({ status: 200, description: 'Comment updated' })
  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body(ValidationPipe) updateCommentDto: UpdateCommentDto,
  ) {
    return this.commentsService.update(id, updateCommentDto);
  }

  @ApiOperation({ summary: 'Delete comment' })
  @ApiResponse({ status: 200, description: 'Comment deleted' })
  @Delete(':id')
  delete(@Param('id') id: string) {
    return this.commentsService.delete(id);
  }
}
