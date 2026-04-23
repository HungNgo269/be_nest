import { Test, TestingModule } from '@nestjs/testing';
import { DatabaseService } from 'src/database/database.service';
import { CacheService } from 'src/infrastructure/cache/cache.service';
import { MyLoggerService } from 'src/my-logger/my-logger.service';
import { CommentsService } from './comments.service';
import { SnowflakeService } from 'src/common/snowflake/snowflake.service';
import { NotificationsService } from '../notifications/notifications.service';
import { BackendCacheService } from '../cache/backend-cache.service';

describe('CommentsService', () => {
  let service: CommentsService;
  const databaseMock = {
    comment: {
      create: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    post: {
      findUnique: jest.fn(),
    },
  };
  const loggerMock = {
    setContext: jest.fn(),
    log: jest.fn(),
    warn: jest.fn(),
  };
  const notificationsMock = {
    createAndDispatch: jest.fn(),
  };
  const cacheMock = {
    getOrLoad: jest.fn(),
    createKey: jest.fn(),
  };
  const backendCacheMock = {
    invalidatePostsProjection: jest.fn(),
    invalidateComments: jest.fn(),
  };

  beforeEach(async () => {
    cacheMock.getOrLoad.mockImplementation(({ loader }) => loader());
    cacheMock.createKey.mockImplementation(
      (scope: string, input?: unknown) => `${scope}:${JSON.stringify(input)}`,
    );
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CommentsService,
        {
          provide: DatabaseService,
          useValue: databaseMock,
        },
        {
          provide: SnowflakeService,
          useValue: { generate: () => BigInt(1) },
        },
        {
          provide: CacheService,
          useValue: cacheMock,
        },
        {
          provide: MyLoggerService,
          useValue: loggerMock,
        },
        {
          provide: NotificationsService,
          useValue: notificationsMock,
        },
        {
          provide: BackendCacheService,
          useValue: backendCacheMock,
        },
      ],
    }).compile();

    service = module.get<CommentsService>(CommentsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
