import { Controller, Get, Post, Delete, Param, Req } from '@nestjs/common';
import { FollowsService } from './follows.service';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Authenticated } from 'src/common/decorators/authenticated.decorator';
import type { RequestWithUser } from '../auth/interface/request.interface';
import { FollowListResponseDto } from './dto/follow-list-response.dto';

@ApiTags('Follows')
@Controller('follows')
export class FollowsController {
  constructor(private readonly followsService: FollowsService) {}

  @ApiOperation({ summary: 'Get user followers' })
  @ApiResponse({
    status: 200,
    description: 'Return user followers',
    type: [FollowListResponseDto],
  })
  @Authenticated()
  @Get(':id/followers')
  getFollowers(@Req() req: RequestWithUser, @Param('id') id: string) {
    return this.followsService.getFollowers(id, req.user?.userId);
  }

  @ApiOperation({ summary: 'Get user following' })
  @ApiResponse({
    status: 200,
    description: 'Return user following',
    type: [FollowListResponseDto],
  })
  @Authenticated()
  @Get(':id/following')
  getFollowing(@Req() req: RequestWithUser, @Param('id') id: string) {
    return this.followsService.getFollowing(id, req.user?.userId);
  }

  @ApiOperation({ summary: 'Follow a user' })
  @ApiResponse({ status: 200, description: 'Followed user successfully' })
  @Authenticated()
  @Post(':id')
  followUser(@Req() req: RequestWithUser, @Param('id') id: string) {
    return this.followsService.followUser(req.user.userId, id);
  }

  @ApiOperation({ summary: 'Unfollow a user' })
  @ApiResponse({ status: 200, description: 'Unfollowed user successfully' })
  @Authenticated()
  @Delete(':id')
  unfollowUser(@Req() req: RequestWithUser, @Param('id') id: string) {
    return this.followsService.unfollowUser(req.user.userId, id);
  }
}
