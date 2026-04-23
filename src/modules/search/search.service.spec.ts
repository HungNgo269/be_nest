import {
  BadRequestException,
  InternalServerErrorException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { CacheService } from 'src/infrastructure/cache/cache.service';
import { SEARCH_ENGINE_PORT } from 'src/infrastructure/search/search-engine.port';
import { MyLoggerService } from 'src/my-logger/my-logger.service';
import { BackendCacheService } from '../cache/backend-cache.service';
import { SearchType } from './dto/search.dto';
import { SearchService } from './search.service';

describe('SearchService', () => {
  let service: SearchService;

  const elasticsearchServiceMock = {
    search: jest.fn(),
    indexDocument: jest.fn(),
  };
  const cacheMock = {
    getOrLoad: jest.fn(),
    createKey: jest.fn(),
  };
  const backendCacheMock = {
    getSearchPostsNamespace: jest.fn().mockReturnValue('search:posts'),
    getSearchUsersNamespace: jest.fn().mockReturnValue('search:users'),
  };
  const loggerMock = {
    setContext: jest.fn(),
    log: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    cacheMock.getOrLoad.mockImplementation(({ loader }) => loader());
    cacheMock.createKey.mockImplementation(
      (scope: string, input?: unknown) => `${scope}:${JSON.stringify(input)}`,
    );

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SearchService,
        {
          provide: SEARCH_ENGINE_PORT,
          useValue: elasticsearchServiceMock,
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

    service = module.get<SearchService>(SearchService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('searches posts and normalizes hits', async () => {
    elasticsearchServiceMock.search.mockResolvedValueOnce({
      hits: {
        total: { value: 1 },
        hits: [
          {
            _id: 'post_1',
            _score: 2.1,
            _source: { content: 'hello world' },
          },
        ],
      },
      took: 12,
    });

    const result = await service.searchPosts('hello', 1, 10);

    expect(elasticsearchServiceMock.search).toHaveBeenCalledWith(
      'posts',
      {
        multi_match: {
          query: 'hello',
          fields: ['content^4'],
          type: 'best_fields',
          fuzziness: 'AUTO',
        },
      },
      { from: 0, size: 10 },
    );

    expect(result).toEqual({
      hits: [
        {
          id: 'post_1',
          score: 2.1,
          content: 'hello world',
        },
      ],
      total: 1,
      page: 1,
      limit: 10,
      took_ms: 12,
    });
  });

  it('searches users and supports wrapped response body', async () => {
    elasticsearchServiceMock.search.mockResolvedValueOnce({
      body: {
        hits: {
          total: 2,
          hits: [
            {
              _id: 'user_1',
              _score: 1.3,
              _source: { name: 'John Doe' },
            },
          ],
        },
        took: 7,
      },
    });

    const result = await service.searchUsers('john', 2, 5);

    expect(elasticsearchServiceMock.search).toHaveBeenCalledWith(
      'users',
      {
        multi_match: {
          query: 'john',
          fields: ['name^6', 'handle^4', 'username^4', 'bio'],
          type: 'best_fields',
          fuzziness: 'AUTO',
        },
      },
      { from: 5, size: 5 },
    );

    expect(result).toEqual({
      hits: [
        {
          id: 'user_1',
          score: 1.3,
          name: 'John Doe',
        },
      ],
      total: 2,
      page: 2,
      limit: 5,
      took_ms: 7,
    });
  });

  it('combines posts and users for all search', async () => {
    const postsResult = {
      hits: [{ id: 'post_1', score: 2, content: 'hello' }],
      total: 3,
      page: 1,
      limit: 10,
      took_ms: 11,
    };
    const usersResult = {
      hits: [{ id: 'user_1', score: 1, name: 'hello user' }],
      total: 4,
      page: 1,
      limit: 10,
      took_ms: 9,
    };

    jest.spyOn(service, 'searchPosts').mockResolvedValueOnce(postsResult);
    jest.spyOn(service, 'searchUsers').mockResolvedValueOnce(usersResult);

    const result = await service.searchAll('hello', 1, 10);

    expect(result).toEqual({
      posts: postsResult.hits,
      users: usersResult.hits,
      total: { posts: 3, users: 4 },
      page: 1,
      limit: 10,
      took_ms: 20,
    });
  });

  it('dispatches to all search by default type', async () => {
    const allSpy = jest.spyOn(service, 'searchAll').mockResolvedValueOnce({
      posts: [],
      users: [],
      total: { posts: 0, users: 0 },
      page: 1,
      limit: 10,
      took_ms: 0,
    });

    await service.search({
      query: 'hello',
      type: undefined,
      page: 1,
      limit: 10,
    });

    expect(allSpy).toHaveBeenCalledWith('hello', 1, 10);
  });

  it('dispatches by explicit type', async () => {
    const usersSpy = jest.spyOn(service, 'searchUsers').mockResolvedValueOnce({
      hits: [],
      total: 0,
      page: 1,
      limit: 10,
      took_ms: 0,
    });

    await service.search({
      query: 'john',
      type: SearchType.USER,
      page: 1,
      limit: 10,
    });

    expect(usersSpy).toHaveBeenCalledWith('john', 1, 10);
  });

  it('throws bad request when query is blank', async () => {
    await expect(
      service.search({
        query: '   ',
        type: SearchType.ALL,
        page: 1,
        limit: 10,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('indexes post document', async () => {
    elasticsearchServiceMock.indexDocument.mockResolvedValueOnce({
      result: 'created',
    });

    const result = await service.indexPost({
      id: 'post_1',
      content: 'hello',
      authorId: 'user_1',
      title: 'hey',
      createdAt: '2026-03-11T11:00:00.000Z',
    });

    expect(elasticsearchServiceMock.indexDocument).toHaveBeenCalledWith(
      'posts',
      'post_1',
      expect.objectContaining({
        id: 'post_1',
        title: 'hey',
        content: 'hello',
        authorId: 'user_1',
      }),
    );
    expect(result).toEqual({
      indexed: true,
      index: 'posts',
      id: 'post_1',
    });
  });

  it('indexes user document', async () => {
    elasticsearchServiceMock.indexDocument.mockResolvedValueOnce({
      result: 'created',
    });

    const result = await service.indexUser({
      id: 'user_1',
      name: 'John',
      handle: 'john.doe',
      bio: 'bio',
    });

    expect(elasticsearchServiceMock.indexDocument).toHaveBeenCalledWith(
      'users',
      'user_1',
      {
        id: 'user_1',
        name: 'John',
        handle: 'john.doe',
        username: 'john.doe',
        bio: 'bio',
      },
    );
    expect(result).toEqual({
      indexed: true,
      index: 'users',
      id: 'user_1',
    });
  });

  it('rethrows as internal server error when elastic query fails', async () => {
    elasticsearchServiceMock.search.mockRejectedValueOnce(new Error('boom'));

    await expect(service.searchPosts('hello', 1, 10)).rejects.toBeInstanceOf(
      InternalServerErrorException,
    );
  });
});
