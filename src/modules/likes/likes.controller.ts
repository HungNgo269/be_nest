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
import { LikesService } from './likes.service';
import { CreateLikeDto } from './dto/create-like.dto';
import { UpdateLikeDto } from './dto/update-like.dto';
import { SkipThrottle, Throttle } from '@nestjs/throttler';
import { MyLoggerService } from 'src/my-logger/my-logger.service';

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

  @ApiOperation({ summary: 'Create like' })
  @ApiResponse({ status: 201, description: 'Like created' })
  @Post()
  create(@Body(ValidationPipe) createLikeDto: CreateLikeDto) {
    return this.likesService.create(createLikeDto);
  }

  @ApiOperation({ summary: 'Update like' })
  @ApiResponse({ status: 200, description: 'Like updated' })
  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body(ValidationPipe) updateLikeDto: UpdateLikeDto,
  ) {
    return this.likesService.update(id, updateLikeDto);
  }

  @ApiOperation({ summary: 'Delete like' })
  @ApiResponse({ status: 200, description: 'Like deleted' })
  @Delete(':id')
  delete(@Param('id') id: string) {
    return this.likesService.delete(id);
  }
}
