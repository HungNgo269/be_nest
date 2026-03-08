import {
  BadRequestException,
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
  UseInterceptors,
  UploadedFiles,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiQuery } from '@nestjs/swagger';
import { PostsService } from './posts.service';
import { CreatePostDto } from './dto/create-post.dto';
import { UpdatePostDto } from './dto/update-post.dto';
import { SkipThrottle, Throttle } from '@nestjs/throttler';
import { MyLoggerService } from 'src/my-logger/my-logger.service';
import { OptionalJwtAuthGuard } from '../auth/guards/optional-jwt-auth.guard';
import { Authenticated } from 'src/common/decorators/authenticated.decorator';
import { OwnerProtected } from 'src/common/decorators/owner-protected.decorator';
import type { RequestWithUser } from '../auth/interface/request.interface';
import type { Request } from 'express';
import { FilesInterceptor } from '@nestjs/platform-express';
import {
  MAX_POST_MEDIA_FILES,
  MAX_POST_MEDIA_SIZE_BYTES,
} from './constants/posts-upload.constants';

type MaybeAuthRequest = Request & { user?: { userId: string } };
type UploadedImageFile = {
  buffer: Buffer;
  mimetype: string;
};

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
  @UseGuards(OptionalJwtAuthGuard)
  @ApiOperation({ summary: 'Get post by id' })
  @ApiResponse({ status: 200, description: 'Return post by id' })
  @Get(':id')
  findOne(@Req() req: MaybeAuthRequest, @Param('id') id: string) {
    return this.postsService.findOne(id, req.user?.userId);
  }

  @Authenticated()
  @ApiOperation({ summary: 'Create post with text or media (image/video)' })
  @ApiResponse({ status: 201, description: 'Post created' })
  @Post()
  @UseInterceptors(
    FilesInterceptor('media', MAX_POST_MEDIA_FILES, {
      limits: { fileSize: MAX_POST_MEDIA_SIZE_BYTES },
      fileFilter: (_req, file, callback) => {
        if (
          !file.mimetype.startsWith('image/') &&
          !file.mimetype.startsWith('video/')
        ) {
          callback(
            new BadRequestException('Only image or video files are allowed'),
            false,
          );
          return;
        }
        callback(null, true);
      },
    }),
  )
  create(
    @Req() req: RequestWithUser,
    @Body() createPostDto: CreatePostDto,
    @UploadedFiles() media: UploadedImageFile[],
  ) {
    const trimmedContent = (createPostDto.content ?? '').trim();
    if (!trimmedContent && (media?.length ?? 0) === 0) {
      throw new BadRequestException(
        'Post must contain text content or at least one media file',
      );
    }

    return this.postsService.createWithPublicMedia(
      req.user.userId,
      trimmedContent,
      media,
    );
  }

  @Authenticated()
  @OwnerProtected('post', 'authorId')
  @ApiOperation({ summary: 'Update post' })
  @ApiResponse({ status: 200, description: 'Post updated' })
  @Patch(':id')
  update(
    @Req() req: RequestWithUser,
    @Param('id') id: string,
    @Body() updatePostDto: UpdatePostDto,
  ) {
    return this.postsService.update(id, req.user.userId, updatePostDto);
  }

  @Authenticated()
  @OwnerProtected('post', 'authorId')
  @ApiOperation({ summary: 'Delete post' })
  @ApiResponse({ status: 200, description: 'Post deleted' })
  @Delete(':id')
  delete(@Req() req: RequestWithUser, @Param('id') id: string) {
    return this.postsService.delete(id, req.user.userId);
  }
}
