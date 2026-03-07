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
import { ApiTags, ApiOperation, ApiResponse, ApiQuery } from '@nestjs/swagger';
import { LikesService } from './likes.service';
import { CreateLikeDto } from './dto/create-like.dto';
import { UpdateLikeDto } from './dto/update-like.dto';
import { SkipThrottle, Throttle } from '@nestjs/throttler';
import { MyLoggerService } from 'src/my-logger/my-logger.service';
import { Authenticated } from 'src/common/decorators/authenticated.decorator';
import { OwnerProtected } from 'src/common/decorators/owner-protected.decorator';
import type { RequestWithUser } from '../auth/interface/request.interface';

@ApiTags('Likes')
@SkipThrottle()
@Controller('likes')
export class LikesController {
  constructor(
    private readonly likesService: LikesService,
    private readonly logger: MyLoggerService,
  ) {
    this.logger.setContext(LikesController.name);
  }

  @SkipThrottle({ default: false })
  @ApiOperation({ summary: 'Get all likes' })
  @ApiQuery({ name: 'postId', required: false })
  @ApiQuery({ name: 'userId', required: false })
  @ApiResponse({ status: 200, description: 'Return all likes' })
  @Get()
  findAll(@Query('postId') postId?: string, @Query('userId') userId?: string) {
    const parts = [
      postId ? `postId=${postId}` : null,
      userId ? `userId=${userId}` : null,
    ].filter(Boolean);
    const query = parts.length ? `?${parts.join('&')}` : '';
    this.logger.log(`GET /likes${query}`);

    return this.likesService.findAll(postId, userId);
  }

  @Throttle({ short: { ttl: 1000, limit: 3 } })
  @ApiOperation({ summary: 'Get like by id' })
  @ApiResponse({ status: 200, description: 'Return like by id' })
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.likesService.findOne(id);
  }

  @Authenticated()
  @ApiOperation({ summary: 'Create like' })
  @ApiResponse({ status: 201, description: 'Like created' })
  @Post()
  create(@Req() req: RequestWithUser, @Body() createLikeDto: CreateLikeDto) {
    return this.likesService.create({
      ...createLikeDto,
      userId: req.user.userId,
    });
  }

  @Authenticated()
  @OwnerProtected('like', 'userId')
  @ApiOperation({ summary: 'Update like' })
  @ApiResponse({ status: 200, description: 'Like updated' })
  @Patch(':id')
  update(
    @Req() req: RequestWithUser,
    @Param('id') id: string,
    @Body() updateLikeDto: UpdateLikeDto,
  ) {
    return this.likesService.update(id, req.user.userId, updateLikeDto);
  }

  @Authenticated()
  @ApiOperation({ summary: 'Delete current user like by post id' })
  @ApiResponse({ status: 200, description: 'Like deleted (or already absent)' })
  @Delete('post/:postId')
  deleteByPost(@Req() req: RequestWithUser, @Param('postId') postId: string) {
    return this.likesService.deleteByPostAndUser(postId, req.user.userId);
  }

  @Authenticated()
  @OwnerProtected('like', 'userId')
  @ApiOperation({ summary: 'Delete like' })
  @ApiResponse({ status: 200, description: 'Like deleted' })
  @Delete(':id')
  delete(@Req() req: RequestWithUser, @Param('id') id: string) {
    return this.likesService.delete(id, req.user.userId);
  }
}
