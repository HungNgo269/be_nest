import { Test, TestingModule } from '@nestjs/testing';
import { SnowflakeService } from 'src/common/snowflake/snowflake.service';
import { CacheService } from 'src/infrastructure/cache/cache.service';
import { DatabaseService } from 'src/database/database.service';
import { MyLoggerService } from 'src/my-logger/my-logger.service';
import { BackendCacheService } from '../cache/backend-cache.service';
import { SearchSyncService } from '../search-sync/search-sync.service';
import { StorageService } from '../storage/storage.service';
import { PostsCommandService } from './posts.command.service';
import { PostsQueryService } from './posts.query.service';
import { PostsService } from './posts.service';

describe('PostsService', () => {
  let service: PostsService;

  const databaseMock = {
    post: {
      create: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    like: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
    },
    $transaction: jest.fn(),
  };
  const loggerMock = {
    setContext: jest.fn(),
    log: jest.fn(),
    warn: jest.fn(),
  };
  const storageMock = {
    uploadPublicFile: jest.fn(),
  };
  const searchSyncMock = {
    enqueuePostUpsert: jest.fn(),
    enqueuePostDelete: jest.fn(),
  };
  const cacheMock = {
    getOrLoad: jest.fn(),
    createKey: jest.fn(),
  };
  const backendCacheMock = {
    invalidatePostsProjection: jest.fn(),
    invalidateUserProfile: jest.fn(),
    invalidateSearchPosts: jest.fn(),
    getPostsProjectionNamespace: jest.fn().mockReturnValue('posts:projection'),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    databaseMock.$transaction.mockImplementation((input) => {
      if (typeof input === 'function') {
        return input(databaseMock);
      }

      return Promise.all(input);
    });
    cacheMock.getOrLoad.mockImplementation(({ loader }) => loader());
    cacheMock.createKey.mockImplementation(
      (scope: string, input?: unknown) => `${scope}:${JSON.stringify(input)}`,
    );

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PostsService,
        PostsQueryService,
        PostsCommandService,
        {
          provide: DatabaseService,
          useValue: databaseMock,
        },
        {
          provide: SnowflakeService,
          useValue: { generate: () => BigInt(1) },
        },
        {
          provide: StorageService,
          useValue: storageMock,
        },
        {
          provide: SearchSyncService,
          useValue: searchSyncMock,
        },
        {
          provide: CacheService,
          useValue: cacheMock,
        },
        {
          provide: BackendCacheService,
          useValue: backendCacheMock,
        },
        {
          provide: MyLoggerService,
          useValue: loggerMock,
        },
      ],
    }).compile();

    service = module.get<PostsService>(PostsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('updates post by id and invalidates related cache namespaces', async () => {
    databaseMock.post.update.mockResolvedValueOnce({
      id: 'p1',
      authorId: 'u1',
      content: 'updated content',
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
    });

    await expect(service.update('p1', { content: 'updated content' })).resolves
      .toEqual({
        id: 'p1',
        authorId: 'u1',
        content: 'updated content',
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
      });
    expect(databaseMock.post.update).toHaveBeenCalledWith({
      where: { id: 'p1' },
      data: { content: 'updated content' },
    });
    expect(backendCacheMock.invalidatePostsProjection).toHaveBeenCalled();
    expect(backendCacheMock.invalidateUserProfile).toHaveBeenCalledWith('u1');
    expect(backendCacheMock.invalidateSearchPosts).toHaveBeenCalled();
  });

  it('deletes post by id and invalidates cache namespaces', async () => {
    databaseMock.post.delete.mockResolvedValueOnce({
      id: 'p1',
      authorId: 'u1',
    });

    await expect(service.delete('p1')).resolves.toEqual({
      id: 'p1',
      authorId: 'u1',
    });
    expect(databaseMock.post.delete).toHaveBeenCalledWith({
      where: { id: 'p1' },
    });
    expect(searchSyncMock.enqueuePostDelete).toHaveBeenCalledWith(
      databaseMock,
      'p1',
    );
    expect(backendCacheMock.invalidatePostsProjection).toHaveBeenCalled();
    expect(backendCacheMock.invalidateUserProfile).toHaveBeenCalledWith('u1');
    expect(backendCacheMock.invalidateSearchPosts).toHaveBeenCalled();
  });

  it('uploads images to public bucket and creates post with media URLs', async () => {
    storageMock.uploadPublicFile
      .mockResolvedValueOnce('https://cdn.example.com/public/img-1')
      .mockResolvedValueOnce('https://cdn.example.com/public/img-2');
    databaseMock.post.create.mockResolvedValueOnce({
      id: '1',
      authorId: 'u1',
      content: 'hello',
      mediaUrls: [
        'https://cdn.example.com/public/img-1',
        'https://cdn.example.com/public/img-2',
      ],
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
    });

    const result = await service.createWithPublicMedia('u1', 'hello', [
      { buffer: Buffer.from('x'), mimetype: 'image/png' },
      { buffer: Buffer.from('y'), mimetype: 'image/png' },
    ]);

    expect(storageMock.uploadPublicFile).toHaveBeenCalledTimes(2);
    expect(databaseMock.post.create).toHaveBeenCalledWith({
      data: {
        id: '1',
        authorId: 'u1',
        content: 'hello',
        mediaUrls: [
          'https://cdn.example.com/public/img-1',
          'https://cdn.example.com/public/img-2',
        ],
      },
    });
    expect(backendCacheMock.invalidatePostsProjection).toHaveBeenCalled();
    expect(backendCacheMock.invalidateUserProfile).toHaveBeenCalledWith('u1');
    expect(backendCacheMock.invalidateSearchPosts).toHaveBeenCalled();
    expect(result).toEqual({
      id: '1',
      authorId: 'u1',
      content: 'hello',
      mediaUrls: [
        'https://cdn.example.com/public/img-1',
        'https://cdn.example.com/public/img-2',
      ],
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
    });
  });
});
