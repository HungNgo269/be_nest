import { Test, TestingModule } from '@nestjs/testing';
import { DatabaseService } from 'src/database/database.service';
import { MyLoggerService } from 'src/my-logger/my-logger.service';
import { PostsService } from './posts.service';
import { SnowflakeService } from 'src/common/snowflake/snowflake.service';
import { StorageService } from '../storage/storage.service';
import { SearchSyncService } from '../search-sync/search-sync.service';

describe('PostsService', () => {
  let service: PostsService;
  const databaseMock = {
    post: {
      create: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    like: {
      findMany: jest.fn(),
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

  beforeEach(async () => {
    jest.clearAllMocks();
    databaseMock.$transaction.mockImplementation(async (callback) =>
      callback(databaseMock),
    );
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PostsService,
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

  it('updates post by id', async () => {
    databaseMock.post.update.mockResolvedValueOnce({
      id: 'p1',
      authorId: 'u1',
      content: 'updated content',
    });

    await expect(
      service.update('p1', 'u1', { content: 'updated content' }),
    ).resolves.toEqual({
      id: 'p1',
      authorId: 'u1',
      content: 'updated content',
    });
    expect(databaseMock.post.update).toHaveBeenCalledWith({
      where: { id: 'p1' },
      data: { content: 'updated content' },
    });
  });

  it('deletes post by id', async () => {
    databaseMock.post.delete.mockResolvedValueOnce({
      id: 'p1',
      authorId: 'u1',
    });

    await expect(service.delete('p1', 'u1')).resolves.toEqual({
      id: 'p1',
      authorId: 'u1',
    });
    expect(databaseMock.post.delete).toHaveBeenCalledWith({
      where: { id: 'p1' },
    });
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
    expect(result).toEqual({
      id: '1',
      authorId: 'u1',
      content: 'hello',
      mediaUrls: [
        'https://cdn.example.com/public/img-1',
        'https://cdn.example.com/public/img-2',
      ],
    });
  });
});
