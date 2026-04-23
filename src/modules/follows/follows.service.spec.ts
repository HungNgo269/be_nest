import { Test, TestingModule } from '@nestjs/testing';
import { FollowsService } from './follows.service';
import { DatabaseService } from 'src/database/database.service';
import { SnowflakeService } from 'src/common/snowflake/snowflake.service';
import { CacheService } from 'src/infrastructure/cache/cache.service';
import { MyLoggerService } from 'src/my-logger/my-logger.service';
import { NotificationsService } from '../notifications/notifications.service';
import { BackendCacheService } from '../cache/backend-cache.service';

describe('FollowsService', () => {
  let service: FollowsService;
  const databaseMock = {
    follow: {
      findUnique: jest.fn(),
      create: jest.fn(),
      delete: jest.fn(),
      findMany: jest.fn(),
    },
  };
  const loggerMock = {
    log: jest.fn(),
  };
  const notificationsMock = {
    createAndDispatch: jest.fn(),
  };
  const cacheMock = {
    getOrLoad: jest.fn(),
    createKey: jest.fn(),
  };
  const backendCacheMock = {
    invalidateUserProfiles: jest.fn(),
    invalidateFollowers: jest.fn(),
    invalidateFollowing: jest.fn(),
    getFollowersNamespace: jest.fn().mockReturnValue('followers'),
    getFollowingNamespace: jest.fn().mockReturnValue('following'),
  };

  beforeEach(async () => {
    cacheMock.getOrLoad.mockImplementation(({ loader }) => loader());
    cacheMock.createKey.mockImplementation(
      (scope: string, input?: unknown) => `${scope}:${JSON.stringify(input)}`,
    );
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FollowsService,
        { provide: DatabaseService, useValue: databaseMock },
        { provide: SnowflakeService, useValue: { generate: () => BigInt(1) } },
        { provide: CacheService, useValue: cacheMock },
        { provide: MyLoggerService, useValue: loggerMock },
        { provide: NotificationsService, useValue: notificationsMock },
        { provide: BackendCacheService, useValue: backendCacheMock },
      ],
    }).compile();

    service = module.get<FollowsService>(FollowsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
