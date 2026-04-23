import { Injectable, NotFoundException } from '@nestjs/common';
import { CACHE_TTL_SECONDS } from 'src/infrastructure/cache/cache.constants';
import { CacheService } from 'src/infrastructure/cache/cache.service';
import { DatabaseService } from 'src/database/database.service';
import { BackendCacheService } from '../cache/backend-cache.service';
import {
  FeedPostsParams,
  FeedPostsResponse,
} from './interface/post.interface';

@Injectable()
export class PostsQueryService {
  constructor(
    private readonly database: DatabaseService,
    private readonly cache: CacheService,
    private readonly backendCache: BackendCacheService,
  ) {}

  async findAll(
    params?: FeedPostsParams & { authorId?: string; viewerId?: string },
  ): Promise<FeedPostsResponse> {
    const page = Math.max(1, Math.floor(params?.page ?? 1));
    const limit = Math.min(20, Math.max(1, Math.floor(params?.limit ?? 5)));
    const skip = (page - 1) * limit;
    const where = params?.authorId ? { authorId: params.authorId } : undefined;

    const cachedFeed = await this.cache.getOrLoad({
      key: this.cache.createKey('posts:feed', {
        authorId: params?.authorId ?? null,
        page,
        limit,
      }),
      ttlSeconds: CACHE_TTL_SECONDS.posts,
      namespaces: [this.backendCache.getPostsProjectionNamespace()],
      metricName: 'posts:feed',
      loader: async () => {
        const [posts, totalPosts] = await this.database.$transaction([
          this.database.post.findMany({
            where,
            orderBy: { createdAt: 'desc' },
            skip,
            take: limit,
            include: {
              author: {
                select: {
                  id: true,
                  handle: true,
                  name: true,
                  email: true,
                  avatarUrl: true,
                  gender: true,
                },
              },
              _count: {
                select: { likes: true, comments: true, shares: true },
              },
            },
          }),
          this.database.post.count({ where }),
        ]);

        return {
          posts: posts.map((post) => ({
            id: post.id,
            content: post.content,
            mediaUrls: post.mediaUrls,
            createdAt: post.createdAt,
            author: post.author,
            commentsCount: post._count.comments,
            likesCount: post._count.likes,
            sharesCount: post._count.shares,
          })),
          pagination: {
            page,
            limit,
            hasMore: skip + posts.length < totalPosts,
            totalPosts,
          },
        };
      },
    });

    const likedPostIds = new Set<string>();
    if (params?.viewerId && cachedFeed.posts.length > 0) {
      const likes = await this.database.like.findMany({
        where: {
          userId: params.viewerId,
          postId: { in: cachedFeed.posts.map((post) => post.id) },
        },
        select: { postId: true },
      });

      for (const like of likes) {
        likedPostIds.add(like.postId);
      }
    }

    return {
      posts: cachedFeed.posts.map((post) => ({
        ...post,
        likedByMe: likedPostIds.has(post.id),
      })),
      pagination: cachedFeed.pagination,
    };
  }

  async findOne(id: string, viewerId?: string) {
    const post = await this.cache.getOrLoad({
      key: this.cache.createKey('posts:detail', { id }),
      ttlSeconds: CACHE_TTL_SECONDS.posts,
      namespaces: [this.backendCache.getPostsProjectionNamespace()],
      metricName: 'posts:detail',
      loader: async () => {
        const foundPost = await this.database.post.findUnique({
          where: { id },
          include: {
            author: {
              select: {
                id: true,
                handle: true,
                name: true,
                email: true,
                avatarUrl: true,
                gender: true,
              },
            },
            _count: {
              select: { likes: true, comments: true, shares: true },
            },
          },
        });

        if (!foundPost) {
          return null;
        }

        return {
          id: foundPost.id,
          content: foundPost.content,
          mediaUrls: foundPost.mediaUrls,
          createdAt: foundPost.createdAt,
          author: foundPost.author,
          commentsCount: foundPost._count.comments,
          likesCount: foundPost._count.likes,
          sharesCount: foundPost._count.shares,
        };
      },
    });

    if (!post) {
      throw new NotFoundException('Post not found');
    }

    const likedByMe = viewerId
      ? !!(await this.database.like.findUnique({
          where: {
            userId_postId: {
              userId: viewerId,
              postId: id,
            },
          },
          select: { id: true },
        }))
      : false;

    return {
      ...post,
      likedByMe,
    };
  }
}
