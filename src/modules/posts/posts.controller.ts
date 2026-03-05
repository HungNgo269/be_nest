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
  ApiQuery,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { PostsService } from './posts.service';
import { CreatePostDto } from './dto/create-post.dto';
import { UpdatePostDto } from './dto/update-post.dto';
import { SkipThrottle, Throttle } from '@nestjs/throttler';
import { MyLoggerService } from 'src/my-logger/my-logger.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { OptionalJwtAuthGuard } from '../auth/guards/optional-jwt-auth.guard';
import { IsOwnerGuard } from 'src/common/guards/is-owner.guard';
import { CheckOwnership } from 'src/common/decorators/check-ownership.decorator';
import type { RequestWithUser } from '../auth/interface/request.interface';
import type { Request } from 'express';

type MaybeAuthRequest = Request & { user?: { userId: string } };

@ApiTags('Posts')
@SkipThrottle()
@Controller('posts')
export class PostsController {
  constructor(
    private readonly postsService: PostsService,
    private readonly logger: MyLoggerService,
  ) {
    this.logger.setContext(PostsController.name);
  }

  @SkipThrottle({ default: false })
  @UseGuards(OptionalJwtAuthGuard)
  @ApiOperation({
    summary: 'Get all posts with nested author, comments, likes',
  })
  @ApiQuery({
    name: 'authorId',
    required: false,
    description: 'Filter by author ID',
  })
  @ApiQuery({
    name: 'page',
    required: false,
    description: 'Page number (default 1)',
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    description: 'Page size (default 5, max 20)',
  })
  @ApiResponse({
    status: 200,
    description: 'Return paginated posts with nested data',
  })
  @Get()
  findAll(
    @Req() req: MaybeAuthRequest,
    @Query('authorId') authorId?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const viewerId = req.user?.userId;
    const parsedPage = Number.parseInt(page ?? '1', 10);
    const parsedLimit = Number.parseInt(limit ?? '5', 10);
    const queryParams = new URLSearchParams();
    if (authorId) queryParams.set('authorId', authorId);
    if (page) queryParams.set('page', page);
    if (limit) queryParams.set('limit', limit);
    const queryString = queryParams.toString();
    this.logger.log(`GET /posts${queryString ? `?${queryString}` : ''}`);
    return this.postsService.findAll({
      authorId,
      viewerId,
      page: Number.isFinite(parsedPage) ? parsedPage : 1,
      limit: Number.isFinite(parsedLimit) ? parsedLimit : 5,
    });
  }

  @Throttle({ short: { ttl: 1000, limit: 3 } })
  @ApiOperation({ summary: 'Get post by id' })
  @ApiResponse({ status: 200, description: 'Return post by id' })
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.postsService.findOne(id);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Create post' })
  @ApiResponse({ status: 201, description: 'Post created' })
  @Post()
  create(
    @Req() req: RequestWithUser,
    @Body(ValidationPipe) createPostDto: CreatePostDto,
  ) {
    return this.postsService.create({
      ...createPostDto,
      authorId: req.user.userId,
    });
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, IsOwnerGuard)
  @CheckOwnership('post', 'authorId')
  @ApiOperation({ summary: 'Update post' })
  @ApiResponse({ status: 200, description: 'Post updated' })
  @Patch(':id')
  update(
    @Req() req: RequestWithUser,
    @Param('id') id: string,
    @Body(ValidationPipe) updatePostDto: UpdatePostDto,
  ) {
    return this.postsService.update(id, req.user.userId, updatePostDto);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, IsOwnerGuard)
  @CheckOwnership('post', 'authorId')
  @ApiOperation({ summary: 'Delete post' })
  @ApiResponse({ status: 200, description: 'Post deleted' })
  @Delete(':id')
  delete(@Req() req: RequestWithUser, @Param('id') id: string) {
    return this.postsService.delete(id, req.user.userId);
  }
}
