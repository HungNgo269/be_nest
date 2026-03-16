import { Test, TestingModule } from '@nestjs/testing';
import { UsersService } from './users.service';
import { DatabaseService } from 'src/database/database.service';
import { SnowflakeService } from 'src/common/snowflake/snowflake.service';
import { MyLoggerService } from 'src/my-logger/my-logger.service';
import { NotFoundException } from '@nestjs/common';
import { StorageService } from '../storage/storage.service';
import { SearchSyncService } from '../search-sync/search-sync.service';

describe('UsersService', () => {
  let service: UsersService;
  const findFirst = jest.fn();
  const postFindMany = jest.fn();
  const postCount = jest.fn();
  const likeFindMany = jest.fn();
  const transaction = jest.fn();

  const databaseMock = {
    user: {
      findFirst,
    },
    post: {
      findMany: postFindMany,
      count: postCount,
    },
    like: {
      findMany: likeFindMany,
    },
    share: {
      findMany: jest.fn(),
    },
    follow: {
      findUnique: jest.fn(),
    },
    friendship: {
      findFirst: jest.fn(),
      count: jest.fn(),
    },
    $transaction: transaction,
  };

  const loggerMock = {
    setContext: jest.fn(),
    log: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  };
  const searchSyncMock = {
    enqueueUserUpsert: jest.fn(),
    enqueueUserDelete: jest.fn(),
  };
  const storageMock = {
    uploadPublicFile: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    transaction.mockImplementation(async (callback) => callback(databaseMock));
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: DatabaseService, useValue: databaseMock },
        { provide: SnowflakeService, useValue: { generate: () => BigInt(1) } },
        { provide: SearchSyncService, useValue: searchSyncMock },
        { provide: StorageService, useValue: storageMock },
        { provide: MyLoggerService, useValue: loggerMock },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('queries posts by resolved user id when profile key is a handle', async () => {
    findFirst.mockResolvedValueOnce({
      id: 'u_1',
      handle: 'john.doe',
      name: 'John Doe',
      email: 'john@example.com',
      gender: 'MALE',
      avatarUrl: null,
    });

    const postRow = {
      id: 'p_1',
      content: 'Hello',
      mediaUrls: [],
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      author: {
        id: 'u_1',
        handle: 'john.doe',
        name: 'John Doe',
        email: 'john@example.com',
      },
      _count: { likes: 0, comments: 0, shares: 0 },
    };

    transaction.mockResolvedValueOnce([[postRow], []]);
    likeFindMany.mockResolvedValueOnce([{ postId: 'p_1' }]);
    databaseMock.friendship.count.mockResolvedValueOnce(0);
    databaseMock.follow.findUnique.mockResolvedValueOnce(null);
    databaseMock.friendship.findFirst.mockResolvedValueOnce(null);

    const result = await service.findProfileWithPosts('john.doe', {
      page: 1,
      limit: 5,
      viewerId: 'viewer_1',
    });

    expect(result.posts[0]?.id).toBe('p_1');
    expect(result.posts[0]?.likedByMe).toBe(true);
    expect(postFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { authorId: 'u_1' },
      }),
    );
  });

  it('throws NotFoundException when user does not exist', async () => {
    findFirst.mockResolvedValueOnce(null);
    await expect(
      service.findProfileWithPosts('missing-user'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
