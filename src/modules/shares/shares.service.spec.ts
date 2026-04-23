import { Test, TestingModule } from '@nestjs/testing';
import { DatabaseService } from 'src/database/database.service';
import { MyLoggerService } from 'src/my-logger/my-logger.service';
import { SnowflakeService } from 'src/common/snowflake/snowflake.service';
import { SharesService } from './shares.service';
import { BackendCacheService } from '../cache/backend-cache.service';

describe('SharesService', () => {
  let service: SharesService;

  const databaseMock = {
    share: {
      upsert: jest.fn(),
    },
  };
  const loggerMock = {
    setContext: jest.fn(),
    log: jest.fn(),
  };
  const backendCacheMock = {
    invalidatePostsProjection: jest.fn(),
    invalidateUserProfile: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SharesService,
        { provide: DatabaseService, useValue: databaseMock },
        { provide: SnowflakeService, useValue: { generate: () => BigInt(1) } },
        { provide: MyLoggerService, useValue: loggerMock },
        { provide: BackendCacheService, useValue: backendCacheMock },
      ],
    }).compile();

    service = module.get<SharesService>(SharesService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('upserts share for user and post', async () => {
    const now = new Date('2026-03-11T00:00:00.000Z');
    const share = { id: '1', userId: 'u1', postId: 'p1', createdAt: now };
    databaseMock.share.upsert.mockResolvedValueOnce(share);

    const result = await service.create('u1', { postId: 'p1' });

    expect(databaseMock.share.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          userId_postId: {
            userId: 'u1',
            postId: 'p1',
          },
        },
        create: expect.objectContaining({
          id: '1',
          userId: 'u1',
          postId: 'p1',
        }),
        update: expect.objectContaining({
          createdAt: expect.any(Date),
        }),
      }),
    );
    expect(result).toEqual(share);
  });
});
