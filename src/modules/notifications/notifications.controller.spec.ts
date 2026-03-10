import { Test, TestingModule } from '@nestjs/testing';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';

describe('NotificationsController', () => {
  let controller: NotificationsController;

  const notificationsServiceMock = {
    getUnreadCount: jest.fn(),
    getNotificationSummary: jest.fn(),
    markAllAsRead: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [NotificationsController],
      providers: [
        {
          provide: NotificationsService,
          useValue: notificationsServiceMock,
        },
      ],
    }).compile();

    controller = module.get<NotificationsController>(NotificationsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('forwards getUnreadCount with req user id', async () => {
    notificationsServiceMock.getUnreadCount.mockResolvedValue({
      unreadCount: 2,
    });
    const req = { user: { userId: 'user-1' } };

    const result = await controller.getUnreadCount(req as never);

    expect(notificationsServiceMock.getUnreadCount).toHaveBeenCalledWith(
      'user-1',
    );
    expect(result).toEqual({ unreadCount: 2 });
  });

  it('forwards getSummary with req user id and query limit', async () => {
    notificationsServiceMock.getNotificationSummary.mockResolvedValue([
      { id: 'bucket-1' },
    ]);
    const req = { user: { userId: 'user-1' } };
    const query = { limit: 10 };

    const result = await controller.getSummary(req as never, query as never);

    expect(
      notificationsServiceMock.getNotificationSummary,
    ).toHaveBeenCalledWith('user-1', 10);
    expect(result).toEqual([{ id: 'bucket-1' }]);
  });

  it('forwards markAllRead with req user id', async () => {
    notificationsServiceMock.markAllAsRead.mockResolvedValue({ success: true });
    const req = { user: { userId: 'user-1' } };

    const result = await controller.markAllRead(req as never);

    expect(notificationsServiceMock.markAllAsRead).toHaveBeenCalledWith(
      'user-1',
    );
    expect(result).toEqual({ success: true });
  });
});
