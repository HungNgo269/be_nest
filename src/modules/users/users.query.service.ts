import { Injectable, NotFoundException } from '@nestjs/common';
import { Gender } from '@prisma/client';
import { CACHE_TTL_SECONDS } from 'src/infrastructure/cache/cache.constants';
import { CacheService } from 'src/infrastructure/cache/cache.service';
import { DatabaseService } from 'src/database/database.service';
import { BackendCacheService } from '../cache/backend-cache.service';
import {
  UserProfileFeedParams,
  UserProfileFeedResponse,
} from './interface/user.apiInterface';
import { ProfileTimelineItem } from './interface/user.interface';

@Injectable()
export class UsersQueryService {
  constructor(
    private readonly database: DatabaseService,
    private readonly cache: CacheService,
    private readonly backendCache: BackendCacheService,
  ) {}

  findAll(genderInput?: string) {
    const gender = genderInput?.toUpperCase() as Gender | undefined;
    return this.cache.getOrLoad({
      key: this.cache.createKey('users:list', {
        gender: gender ?? null,
      }),
      ttlSeconds: CACHE_TTL_SECONDS.userProfiles,
      namespaces: [this.backendCache.getUsersDirectoryNamespace()],
      metricName: 'users:list',
      loader: () =>
        this.database.user.findMany({
          where: gender ? { gender } : undefined,
        }),
    });
  }

  async findOne(id: string) {
    const user = await this.cache.getOrLoad({
      key: this.cache.createKey('users:detail', { id }),
      ttlSeconds: CACHE_TTL_SECONDS.userProfiles,
      namespaces: [this.backendCache.getUsersDirectoryNamespace()],
      metricName: 'users:detail',
      loader: () =>
        this.database.user.findFirst({
          where: {
            OR: [{ id }, { handle: id }],
          },
        }),
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return user;
  }

  async findProfileWithPosts(
    userId: string,
    params?: UserProfileFeedParams,
  ): Promise<UserProfileFeedResponse> {
    const page = Math.max(1, Math.floor(params?.page ?? 1));
    const limit = Math.min(20, Math.max(1, Math.floor(params?.limit ?? 5)));

    const user = await this.database.user.findFirst({
      where: {
        OR: [{ id: userId }, { handle: userId }],
      },
      select: {
        id: true,
        handle: true,
        name: true,
        email: true,
        gender: true,
        avatarUrl: true,
        bio: true,
        _count: {
          select: { followers: true, following: true },
        },
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const skip = (page - 1) * limit;

    const cachedProfile = await this.cache.getOrLoad({
      key: this.cache.createKey('users:profile', {
        userId: user.id,
        page,
        limit,
      }),
      ttlSeconds: CACHE_TTL_SECONDS.userProfiles,
      namespaces: [
        this.backendCache.getUserProfileNamespace(user.id),
        this.backendCache.getPostsProjectionNamespace(),
      ],
      metricName: 'users:profile',
      loader: async () => {
        const [posts, shares, friendsCount] = await this.database.$transaction([
          this.database.post.findMany({
            where: { authorId: user.id },
            orderBy: { createdAt: 'desc' },
            include: {
              author: {
                select: {
                  id: true,
                  handle: true,
                  name: true,
                  email: true,
                  avatarUrl: true,
                },
              },
              _count: {
                select: { likes: true, comments: true, shares: true },
              },
            },
          }),
          this.database.share.findMany({
            where: { userId: user.id },
            orderBy: { createdAt: 'desc' },
            include: {
              post: {
                include: {
                  author: {
                    select: {
                      id: true,
                      handle: true,
                      name: true,
                      email: true,
                      avatarUrl: true,
                    },
                  },
                  _count: {
                    select: { likes: true, comments: true, shares: true },
                  },
                },
              },
            },
          }),
          this.database.friendship.count({
            where: {
              status: 'ACCEPTED',
              OR: [{ senderId: user.id }, { receiverId: user.id }],
            },
          }),
        ]);

        const mappedPosts: ProfileTimelineItem[] = posts.map((post) => ({
          id: post.id,
          content: post.content,
          mediaUrls: post.mediaUrls,
          createdAt: post.createdAt,
          author: post.author,
          commentsCount: post._count.comments,
          likesCount: post._count.likes,
          sharesCount: post._count.shares,
          targetPostId: post.id,
          sortAt: post.createdAt,
        }));

        const mappedShares: ProfileTimelineItem[] = shares.map((share) => ({
          id: share.id,
          sourcePostId: share.post.id,
          content: share.post.content,
          mediaUrls: share.post.mediaUrls,
          createdAt: share.createdAt,
          sharedAt: share.createdAt,
          sharedBy: {
            id: user.id,
            handle: user.handle,
            name: user.name,
            email: user.email,
            avatarUrl: user.avatarUrl,
          },
          author: share.post.author,
          commentsCount: share.post._count.comments,
          likesCount: share.post._count.likes,
          sharesCount: share.post._count.shares,
          targetPostId: share.post.id,
          sortAt: share.createdAt,
        }));

        const timeline = [...mappedPosts, ...mappedShares].sort(
          (a, b) => b.sortAt.getTime() - a.sortAt.getTime(),
        );
        const totalPosts = timeline.length;
        const paginatedItems = timeline.slice(skip, skip + limit);

        return {
          user: {
            id: user.id,
            handle: user.handle,
            name: user.name,
            email: user.email,
            gender: user.gender,
            avatarUrl: user.avatarUrl,
            bio: user.bio,
            friendsCount,
            followersCount: user._count?.followers || 0,
            followingCount: user._count?.following || 0,
          },
          posts: paginatedItems,
          pagination: {
            page,
            limit,
            hasMore: skip + paginatedItems.length < totalPosts,
            totalPosts,
          },
        };
      },
    });

    const likedByMeByPostId = new Set<string>();
    if (params?.viewerId && cachedProfile.posts.length > 0) {
      const likes = await this.database.like.findMany({
        where: {
          userId: params.viewerId,
          postId: { in: cachedProfile.posts.map((post) => post.targetPostId) },
        },
        select: {
          postId: true,
        },
      });

      for (const like of likes) {
        likedByMeByPostId.add(like.postId);
      }
    }

    let isFollowing = false;
    if (params?.viewerId && params.viewerId !== user.id) {
      const followRecord = await this.database.follow.findUnique({
        where: {
          followerId_followingId: {
            followerId: params.viewerId,
            followingId: user.id,
          },
        },
      });

      if (followRecord) {
        isFollowing = true;
      }
    }

    let friendshipStatus:
      | 'NONE'
      | 'PENDING_SENT'
      | 'PENDING_RECEIVED'
      | 'ACCEPTED' = 'NONE';

    if (params?.viewerId && params.viewerId !== user.id) {
      const friendship = await this.database.friendship.findFirst({
        where: {
          OR: [
            { senderId: params.viewerId, receiverId: user.id },
            { senderId: user.id, receiverId: params.viewerId },
          ],
        },
      });

      if (friendship) {
        if (friendship.status === 'ACCEPTED') {
          friendshipStatus = 'ACCEPTED';
        } else if (friendship.status === 'PENDING') {
          friendshipStatus =
            friendship.senderId === params.viewerId
              ? 'PENDING_SENT'
              : 'PENDING_RECEIVED';
        }
      }
    }

    return {
      user: {
        ...cachedProfile.user,
        isFollowing,
        friendshipStatus,
      },
      posts: cachedProfile.posts.map((post) => ({
        id: post.id,
        sourcePostId: post.sourcePostId,
        content: post.content,
        mediaUrls: post.mediaUrls,
        createdAt: post.createdAt,
        sharedAt: post.sharedAt,
        sharedBy: post.sharedBy,
        author: post.author,
        commentsCount: post.commentsCount,
        likesCount: post.likesCount,
        sharesCount: post.sharesCount,
        likedByMe: likedByMeByPostId.has(post.targetPostId),
      })),
      pagination: cachedProfile.pagination,
    };
  }
}
