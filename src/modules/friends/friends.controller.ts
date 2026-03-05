import {
  Controller,
  Get,
  Post,
  Delete,
  Patch,
  Param,
  UseGuards,
  Req,
} from '@nestjs/common';
import { FriendsService } from './friends.service';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import type { RequestWithUser } from '../auth/interface/request.interface';
import { FriendListResponseDto } from './dto/friend-list-response.dto';

@ApiTags('Friends')
@Controller('friends')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
export class FriendsController {
  constructor(private readonly friendsService: FriendsService) {}

  @ApiOperation({ summary: 'Get user friends list' })
  @ApiResponse({ status: 200, description: 'Return user friends', type: [FriendListResponseDto] })
  @Get(':id')
  getFriends(@Req() req: RequestWithUser, @Param('id') id: string) {
    return this.friendsService.getFriends(id, req.user?.userId);
  }

  @ApiOperation({ summary: 'Get pending friend requests (incoming + outgoing)' })
  @ApiResponse({ status: 200, description: 'Return pending friend requests' })
  @Get('requests/pending')
  getPendingRequests(@Req() req: RequestWithUser) {
    return this.friendsService.getPendingRequests(req.user.userId);
  }

  @ApiOperation({ summary: 'Get friendship status with another user' })
  @ApiResponse({ status: 200, description: 'Return friendship status' })
  @Get(':id/status')
  getFriendshipStatus(@Req() req: RequestWithUser, @Param('id') id: string) {
    return this.friendsService.getFriendshipStatus(req.user.userId, id);
  }

  @ApiOperation({ summary: 'Send a friend request' })
  @ApiResponse({ status: 201, description: 'Friend request sent' })
  @Post(':id/request')
  sendFriendRequest(@Req() req: RequestWithUser, @Param('id') id: string) {
    return this.friendsService.sendFriendRequest(req.user.userId, id);
  }

  @ApiOperation({ summary: 'Cancel a sent friend request' })
  @ApiResponse({ status: 200, description: 'Friend request cancelled' })
  @Delete(':id/request')
  cancelFriendRequest(@Req() req: RequestWithUser, @Param('id') id: string) {
    return this.friendsService.cancelFriendRequest(req.user.userId, id);
  }

  @ApiOperation({ summary: 'Accept a friend request' })
  @ApiResponse({ status: 200, description: 'Friend request accepted' })
  @Patch(':id/accept')
  acceptFriendRequest(@Req() req: RequestWithUser, @Param('id') id: string) {
    return this.friendsService.acceptFriendRequest(req.user.userId, id);
  }

  @ApiOperation({ summary: 'Decline a friend request' })
  @ApiResponse({ status: 200, description: 'Friend request declined' })
  @Patch(':id/decline')
  declineFriendRequest(@Req() req: RequestWithUser, @Param('id') id: string) {
    return this.friendsService.declineFriendRequest(req.user.userId, id);
  }

  @ApiOperation({ summary: 'Remove a friend' })
  @ApiResponse({ status: 200, description: 'Friend removed' })
  @Delete(':id')
  removeFriend(@Req() req: RequestWithUser, @Param('id') id: string) {
    return this.friendsService.removeFriend(req.user.userId, id);
  }
}
