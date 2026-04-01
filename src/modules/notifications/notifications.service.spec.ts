import { Test, TestingModule } from '@nestjs/testing';
import { NotificationType } from '@prisma/client';
import { SnowflakeService } from 'src/common/snowflake/snowflake.service';
import { DatabaseService } from 'src/database/database.service';
import { MyLoggerService } from 'src/my-logger/my-logger.service';
import { NotificationsGateway } from './notifications.gateway';
import { NotificationsCacheService } from './notifications.cache.service';
import { NotificationsService } from './notifications.service';

describe('NotificationsService', () => {
  let service: NotificationsService;

  const databaseMock = {
    notification: {
      create: jest.fn(),
      count: jest.fn(),
      findMany: jest.fn(),
      updateMany: jest.fn(),
    },
    user: {
      findMany: jest.fn(),
    },
  };

  const snowflakeMock = {
    generate: jest.fn(() => BigInt(1)),
  };

  const loggerMock = {
    setContext: jest.fn(),
    log: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  };

  const cacheMock = {
    updateBucket: jest.fn(),
    incrementUnread: jest.fn(),
    getUnreadCount: jest.fn(),
    setUnreadCount: jest.fn(),
    clearBuckets: jest.fn(),
    isEnabled: jest.fn(),
    getBucketSnapshots: jest.fn(),
  };

  const gatewayMock = {
    emitUnreadCount: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NotificationsService,
        { provide: DatabaseService, useValue: databaseMock },
        { provide: SnowflakeService, useValue: snowflakeMock },
        { provide: MyLoggerService, useValue: loggerMock },
        { provide: NotificationsCacheService, useValue: cacheMock },
        { provide: NotificationsGateway, useValue: gatewayMock },
      ],
    }).compile();

    service = module.get<NotificationsService>(NotificationsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('returns cached unread count when available', async () => {
    cacheMock.getUnreadCount.mockResolvedValue(5);

    const result = await service.getUnreadCount('user-1');

    expect(result).toEqual({ unreadCount: 5 });
    expect(databaseMock.notification.count).not.toHaveBeenCalled();
  });

  it('falls back to db unread count and caches when redis is enabled', async () => {
    cacheMock.getUnreadCount.mockResolvedValue(null);
    cacheMock.isEnabled.mockReturnValue(true);
    databaseMock.notification.count.mockResolvedValue(9);

    const result = await service.getUnreadCount('user-1');

    expect(databaseMock.notification.count).toHaveBeenCalledWith({
      where: { userId: 'user-1', isRead: false },
    });
    expect(cacheMock.setUnreadCount).toHaveBeenCalledWith('user-1', 9);
    expect(result).toEqual({ unreadCount: 9 });
  });

  it('markAllAsRead updates db, cache and socket badge', async () => {
    databaseMock.notification.updateMany.mockResolvedValue({ count: 3 });

    const result = await service.markAllAsRead('user-1');

    expect(databaseMock.notification.updateMany).toHaveBeenCalledWith({
      where: { userId: 'user-1', isRead: false },
      data: { isRead: true },
    });
    expect(cacheMock.setUnreadCount).toHaveBeenCalledWith('user-1', 0);
    expect(cacheMock.clearBuckets).toHaveBeenCalledWith('user-1');
    expect(gatewayMock.emitUnreadCount).toHaveBeenCalledWith('user-1', 0);
    expect(result).toEqual({ success: true });
  });

  it('createAndDispatch persists notification and emits unread count', async () => {
    const createdAt = new Date('2026-01-01T00:00:00.000Z');
    jest.useFakeTimers().setSystemTime(createdAt);

    try {
      databaseMock.notification.create.mockResolvedValue({ id: 'notif-1' });
      cacheMock.incrementUnread.mockResolvedValue(4);

      const result = await service.createAndDispatch({
        userId: 'user-1',
        type: NotificationType.LIKE,
        actorId: 'actor-1',
        referenceId: 'post-1',
        message: 'liked your post',
      });

      expect(databaseMock.notification.create).toHaveBeenCalled();
      expect(cacheMock.updateBucket).toHaveBeenCalledWith({
        userId: 'user-1',
        bucketId: `${NotificationType.LIKE}:post-1`,
        type: NotificationType.LIKE,
        referenceId: 'post-1',
        actorId: 'actor-1',
        createdAtIso: createdAt.toISOString(),
      });
      expect(gatewayMock.emitUnreadCount).toHaveBeenCalledWith('user-1', 4);
      expect(result).toEqual({ id: 'notif-1' });
    } finally {
      jest.useRealTimers();
    }
  });
});
