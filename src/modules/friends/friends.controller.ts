import { Controller, Get, Param, UseGuards, Req } from '@nestjs/common';
import { FriendsService } from './friends.service';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import type { RequestWithUser } from '../auth/types/request.types';

@ApiTags('Friends')
@Controller('friends')
export class FriendsController {
  constructor(private readonly friendsService: FriendsService) {}

  @ApiOperation({ summary: 'Get user friends' })
  @ApiResponse({ status: 200, description: 'Return user friends' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Get(':id')
  getFriends(@Req() req: RequestWithUser, @Param('id') id: string) {
    return this.friendsService.getFriends(id, req.user?.userId);
  }
}
