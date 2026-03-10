import { Controller, Get, Post, Query, Req } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Authenticated } from 'src/common/decorators/authenticated.decorator';
import type { RequestWithUser } from '../auth/interface/request.interface';
import { ListNotificationsQueryDto } from './dto/list-notifications-query.dto';
import { NotificationsService } from './notifications.service';

@ApiTags('Notifications')
@Authenticated()
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @ApiOperation({ summary: 'Get unread notifications count' })
  @ApiResponse({ status: 200, description: 'Unread count returned' })
  @Get('unread-count')
  getUnreadCount(@Req() req: RequestWithUser) {
    return this.notificationsService.getUnreadCount(req.user.userId);
  }

  @ApiOperation({ summary: 'Get grouped notification summary' })
  @ApiQuery({ name: 'limit', required: false })
  @ApiResponse({ status: 200, description: 'Summary returned' })
  @Get('summary')
  getSummary(
    @Req() req: RequestWithUser,
    @Query() query: ListNotificationsQueryDto,
  ) {
    return this.notificationsService.getNotificationSummary(
      req.user.userId,
      query.limit,
    );
  }

  @ApiOperation({ summary: 'Mark all notifications as read' })
  @ApiResponse({ status: 200, description: 'All notifications marked as read' })
  @Post('mark-all-read')
  markAllRead(@Req() req: RequestWithUser) {
    return this.notificationsService.markAllAsRead(req.user.userId);
  }
}
