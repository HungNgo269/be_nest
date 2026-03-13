import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { SearchService } from './search.service';
import { SearchDto } from './dto/search.dto';
import { IndexPostDto } from './dto/index-post.dto';
import { IndexUserDto } from './dto/index-user.dto';
import { MyLoggerService } from 'src/my-logger/my-logger.service';

const SEARCH_THROTTLE = {
  short: { ttl: 1000, limit: 8 },
  long: { ttl: 60000, limit: 240 },
};

@ApiTags('Search')
@Controller('search')
export class SearchController {
  constructor(
    private readonly searchService: SearchService,
    private readonly logger: MyLoggerService,
  ) {
    this.logger.setContext(SearchController.name);
  }

  @Get()
  @Throttle(SEARCH_THROTTLE)
  @ApiOperation({
    summary: 'Search posts/users in Elasticsearch',
  })
  @ApiResponse({
    status: 200,
    description: 'Search result',
  })
  async search(@Query() payload: SearchDto) {
    const data = await this.searchService.search(payload);
    return { success: true, data };
  }

  @Get('posts')
  @Throttle(SEARCH_THROTTLE)
  @ApiOperation({
    summary: 'Search posts only',
  })
  @ApiResponse({
    status: 200,
    description: 'Posts search result',
  })
  async searchPosts(@Query() payload: SearchDto) {
    const data = await this.searchService.searchPosts(
      payload.query,
      payload.page,
      payload.limit,
    );
    return { success: true, data };
  }

  @Get('users')
  @Throttle(SEARCH_THROTTLE)
  @ApiOperation({
    summary: 'Search users only',
  })
  @ApiResponse({
    status: 200,
    description: 'Users search result',
  })
  async searchUsers(@Query() payload: SearchDto) {
    const data = await this.searchService.searchUsers(
      payload.query,
      payload.page,
      payload.limit,
    );
    return { success: true, data };
  }

  @Post('index/post')
  @ApiOperation({
    summary: 'Index one post document into Elasticsearch',
  })
  @ApiResponse({
    status: 201,
    description: 'Post indexed',
  })
  async indexPost(@Body() payload: IndexPostDto) {
    const data = await this.searchService.indexPost(payload);
    return { success: true, data };
  }

  @Post('index/user')
  @ApiOperation({
    summary: 'Index one user document into Elasticsearch',
  })
  @ApiResponse({
    status: 201,
    description: 'User indexed',
  })
  async indexUser(@Body() payload: IndexUserDto) {
    const data = await this.searchService.indexUser(payload);
    return { success: true, data };
  }
}
