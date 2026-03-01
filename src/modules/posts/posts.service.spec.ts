import { Test, TestingModule } from '@nestjs/testing';
import { DatabaseService } from 'src/database/database.service';
import { MyLoggerService } from 'src/my-logger/my-logger.service';
import { PostsService } from './posts.service';
import { SnowflakeService } from 'src/common/snowflake/snowflake.service';
import { ForbiddenException, NotFoundException } from '@nestjs/common';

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
});
