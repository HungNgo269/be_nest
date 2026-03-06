import { Test, TestingModule } from '@nestjs/testing';
import { DatabaseService } from 'src/database/database.service';
import { MyLoggerService } from 'src/my-logger/my-logger.service';
import { PostsService } from './posts.service';
import { SnowflakeService } from 'src/common/snowflake/snowflake.service';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { StorageService } from '../storage/storage.service';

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
  };
  const loggerMock = {
    setContext: jest.fn(),
    log: jest.fn(),
    warn: jest.fn(),
  };
  const storageMock = {
    uploadPublicFile: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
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

  it('throws NotFoundException when updating a missing post', async () => {
    databaseMock.post.findUnique.mockResolvedValueOnce(null);

    await expect(
      service.update('missing-post', 'u1', { content: 'updated content' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('throws ForbiddenException when updating a post owned by another user', async () => {
    databaseMock.post.findUnique.mockResolvedValueOnce({
      id: 'p1',
      authorId: 'owner-user',
    });

    await expect(
      service.update('p1', 'different-user', { content: 'updated content' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('deletes post when request user is owner', async () => {
    databaseMock.post.findUnique.mockResolvedValueOnce({
      id: 'p1',
      authorId: 'u1',
    });
    databaseMock.post.delete.mockResolvedValueOnce({ id: 'p1' });

    await expect(service.delete('p1', 'u1')).resolves.toEqual({ id: 'p1' });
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

    const result = await service.createWithPublicImages('u1', 'hello', [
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
