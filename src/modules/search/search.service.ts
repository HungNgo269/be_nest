import {
  BadRequestException,
  Inject,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import { CACHE_TTL_SECONDS } from 'src/infrastructure/cache/cache.constants';
import { CacheService } from 'src/infrastructure/cache/cache.service';
import { SEARCH_ENGINE_PORT } from 'src/infrastructure/search/search-engine.port';
import {
  SEARCH_INDEX_POSTS,
  SEARCH_INDEX_USERS,
} from 'src/infrastructure/search/constants/search-index.constants';
import type { SearchEnginePort } from 'src/infrastructure/search/search-engine.port';
import { MyLoggerService } from 'src/my-logger/my-logger.service';
import { BackendCacheService } from '../cache/backend-cache.service';
import { IndexPostDto } from './dto/index-post.dto';
import { IndexUserDto } from './dto/index-user.dto';
import { SearchDto, SearchType } from './dto/search.dto';
import type {
  ElasticSearchBody,
  SearchHitsResponse,
} from './interface/search-response.interface';

const POST_SEARCH_FIELDS = ['content^4'];
const USER_SEARCH_FIELDS = ['name^6', 'handle^4', 'username^4', 'bio'];

@Injectable()
export class SearchService {
  constructor(
    @Inject(SEARCH_ENGINE_PORT)
    private readonly searchEngine: SearchEnginePort,
    private readonly cache: CacheService,
    private readonly backendCache: BackendCacheService,
    private readonly logger: MyLoggerService,
  ) {
    this.logger.setContext(SearchService.name);
  }

  async search(payload: SearchDto) {
    const query = payload.query.trim();
    if (!query) {
      throw new BadRequestException('query is required');
    }

    const page = payload.page ?? 1;
    const limit = payload.limit ?? 10;
    const type = payload.type ?? SearchType.ALL;

    switch (type) {
      case SearchType.POST:
        return this.searchPosts(query, page, limit);
      case SearchType.USER:
        return this.searchUsers(query, page, limit);
      case SearchType.ALL:
        return this.searchAll(query, page, limit);
      default:
        throw new BadRequestException('Unsupported search type');
    }
  }

  async searchPosts(
    query: string,
    page = 1,
    limit = 10,
  ): Promise<SearchHitsResponse> {
    const from = (page - 1) * limit;

    try {
      return await this.cache.getOrLoad({
        key: this.cache.createKey('search:posts', { query, page, limit }),
        ttlSeconds: CACHE_TTL_SECONDS.search,
        namespaces: [this.backendCache.getSearchPostsNamespace()],
        metricName: 'search:posts',
        loader: async () => {
          const response = await this.searchEngine.search(
            SEARCH_INDEX_POSTS,
            {
              multi_match: {
                query,
                fields: POST_SEARCH_FIELDS,
                type: 'best_fields',
                fuzziness: 'AUTO',
              },
            },
            { from, size: limit },
          );

          return this.normalizeHits(response, page, limit);
        },
      });
    } catch (error) {
      this.logger.error(
        `Failed to search posts with query "${query}"`,
        error instanceof Error ? error.stack : undefined,
      );
      throw new InternalServerErrorException('Failed to search posts');
    }
  }

  async searchUsers(
    query: string,
    page = 1,
    limit = 10,
  ): Promise<SearchHitsResponse> {
    const from = (page - 1) * limit;

    try {
      return await this.cache.getOrLoad({
        key: this.cache.createKey('search:users', { query, page, limit }),
        ttlSeconds: CACHE_TTL_SECONDS.search,
        namespaces: [this.backendCache.getSearchUsersNamespace()],
        metricName: 'search:users',
        loader: async () => {
          const response = await this.searchEngine.search(
            SEARCH_INDEX_USERS,
            {
              multi_match: {
                query,
                fields: USER_SEARCH_FIELDS,
                type: 'best_fields',
                fuzziness: 'AUTO',
              },
            },
            { from, size: limit },
          );

          return this.normalizeHits(response, page, limit);
        },
      });
    } catch (error) {
      this.logger.error(
        `Failed to search users with query "${query}"`,
        error instanceof Error ? error.stack : undefined,
      );
      throw new InternalServerErrorException('Failed to search users');
    }
  }

  async searchAll(query: string, page = 1, limit = 10) {
    const [posts, users] = await Promise.all([
      this.searchPosts(query, page, limit),
      this.searchUsers(query, page, limit),
    ]);

    return {
      posts: posts.hits,
      users: users.hits,
      total: {
        posts: posts.total,
        users: users.total,
      },
      page,
      limit,
      took_ms: posts.took_ms + users.took_ms,
    };
  }

  async indexPost(payload: IndexPostDto) {
    const createdAt = payload.createdAt ?? new Date().toISOString();
    const document = {
      id: payload.id,
      title: payload.title,
      content: payload.content,
      authorId: payload.authorId,
      createdAt,
    };

    try {
      await this.searchEngine.indexDocument(
        SEARCH_INDEX_POSTS,
        payload.id,
        document,
      );
      return {
        indexed: true,
        index: SEARCH_INDEX_POSTS,
        id: payload.id,
      };
    } catch (error) {
      this.logger.error(
        `Failed to index post "${payload.id}"`,
        error instanceof Error ? error.stack : undefined,
      );
      throw new InternalServerErrorException('Failed to index post');
    }
  }

  async indexUser(payload: IndexUserDto) {
    const document = {
      id: payload.id,
      name: payload.name,
      handle: payload.handle ?? payload.username,
      username: payload.username ?? payload.handle,
      bio: payload.bio,
    };

    try {
      await this.searchEngine.indexDocument(
        SEARCH_INDEX_USERS,
        payload.id,
        document,
      );
      return {
        indexed: true,
        index: SEARCH_INDEX_USERS,
        id: payload.id,
      };
    } catch (error) {
      this.logger.error(
        `Failed to index user "${payload.id}"`,
        error instanceof Error ? error.stack : undefined,
      );
      throw new InternalServerErrorException('Failed to index user');
    }
  }

  private normalizeHits(
    response: unknown,
    page: number,
    limit: number,
  ): SearchHitsResponse {
    const body = this.extractBody(response);
    const totalRaw = body?.hits?.total;
    const total =
      typeof totalRaw === 'number' ? totalRaw : (totalRaw?.value ?? 0);
    const hits = (body?.hits?.hits ?? []).map((hit) => {
      const sourceId = hit._source?.id;
      return {
        id:
          hit._id ??
          (typeof sourceId === 'string' ? sourceId : String(sourceId)),
        score: hit._score ?? 0,
        ...(hit._source ?? {}),
      };
    });

    return {
      hits,
      total,
      page,
      limit,
      took_ms: body?.took ?? 0,
    };
  }

  private extractBody(response: unknown): ElasticSearchBody | undefined {
    if (!response || typeof response !== 'object') {
      return undefined;
    }

    const wrapped = response as { body?: ElasticSearchBody };
    if (wrapped.body) {
      return wrapped.body;
    }

    return response as ElasticSearchBody;
  }
}
