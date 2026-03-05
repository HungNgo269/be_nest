import { Controller, Get, Post, Delete, Param, UseGuards, Req } from '@nestjs/common';
import { FollowsService } from './follows.service';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import type { RequestWithUser } from '../auth/interface/request.interface';
import { FollowListResponseDto } from './dto/follow-list-response.dto';

@ApiTags('Follows')
@Controller('follows')
export class FollowsController {
  constructor(private readonly followsService: FollowsService) {}

  @ApiOperation({ summary: 'Get user followers' })
  @ApiResponse({ status: 200, description: 'Return user followers', type: [FollowListResponseDto] })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Get(':id/followers')
  getFollowers(@Req() req: RequestWithUser, @Param('id') id: string) {
    return this.followsService.getFollowers(id, req.user?.userId);
  }

  @ApiOperation({ summary: 'Get user following' })
  @ApiResponse({ status: 200, description: 'Return user following', type: [FollowListResponseDto] })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Get(':id/following')
  getFollowing(@Req() req: RequestWithUser, @Param('id') id: string) {
    return this.followsService.getFollowing(id, req.user?.userId);
  }

  @ApiOperation({ summary: 'Follow a user' })
  @ApiResponse({ status: 200, description: 'Followed user successfully' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Post(':id')
  followUser(@Req() req: RequestWithUser, @Param('id') id: string) {
    return this.followsService.followUser(req.user.userId, id);
  }

  @ApiOperation({ summary: 'Unfollow a user' })
  @ApiResponse({ status: 200, description: 'Unfollowed user successfully' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Delete(':id')
  unfollowUser(@Req() req: RequestWithUser, @Param('id') id: string) {
    return this.followsService.unfollowUser(req.user.userId, id);
  }
}
