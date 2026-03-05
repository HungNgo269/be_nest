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
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiQuery,
} from '@nestjs/swagger';
import { CommentsService } from './comments.service';
import { CreateCommentDto } from './dto/create-comment.dto';
import { UpdateCommentDto } from './dto/update-comment.dto';
import { SkipThrottle, Throttle } from '@nestjs/throttler';
import { MyLoggerService } from 'src/my-logger/my-logger.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { IsOwnerGuard } from 'src/common/guards/is-owner.guard';
import { CheckOwnership } from 'src/common/decorators/check-ownership.decorator';
import type { RequestWithUser } from '../auth/interface/request.interface';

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
    @Query('skip') skip?: string,
    @Query('take') take?: string,
  ) {
    const withReplies = includeReplies === 'true' || includeReplies === '1';
    const parts = [
      postId ? `postId=${postId}` : null,
      authorId ? `authorId=${authorId}` : null,
      parentId ? `parentId=${parentId}` : null,
      withReplies ? 'includeReplies=true' : null,
      skip ? `skip=${skip}` : null,
      take ? `take=${take}` : null,
    ].filter(Boolean);
    const query = parts.length ? `?${parts.join('&')}` : '';
    this.logger.log(`GET /comments${query}`);

    return this.commentsService.findAll(
      postId,
      authorId,
      parentId,
      withReplies,
      skip ? parseInt(skip, 10) : undefined,
      take ? parseInt(take, 10) : undefined,
    );
  }

  @Throttle({ short: { ttl: 1000, limit: 3 } })
  @ApiOperation({ summary: 'Get comment by id' })
  @ApiResponse({ status: 200, description: 'Return comment by id' })
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.commentsService.findOne(id);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Create comment' })
  @ApiResponse({ status: 201, description: 'Comment created' })
  @Post()
  create(
    @Req() req: RequestWithUser,
    @Body(ValidationPipe) createCommentDto: CreateCommentDto,
  ) {
    return this.commentsService.create({
      ...createCommentDto,
      authorId: req.user.userId,
    });
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, IsOwnerGuard)
  @CheckOwnership('comment', 'authorId')
  @ApiOperation({ summary: 'Update comment' })
  @ApiResponse({ status: 200, description: 'Comment updated' })
  @Patch(':id')
  update(
    @Req() req: RequestWithUser,
    @Param('id') id: string,
    @Body(ValidationPipe) updateCommentDto: UpdateCommentDto,
  ) {
    return this.commentsService.update(id, req.user.userId, updateCommentDto);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, IsOwnerGuard)
  @CheckOwnership('comment', ['authorId', 'post.authorId'])
  @ApiOperation({ summary: 'Delete comment' })
  @ApiResponse({ status: 200, description: 'Comment deleted' })
  @Delete(':id')
  delete(@Req() req: RequestWithUser, @Param('id') id: string) {
    return this.commentsService.delete(id, req.user.userId);
  }
}
