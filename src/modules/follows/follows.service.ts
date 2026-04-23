import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { SnowflakeService } from '../../common/snowflake/snowflake.service';
import { MyLoggerService } from '../../my-logger/my-logger.service';
import { CACHE_TTL_SECONDS } from 'src/infrastructure/cache/cache.constants';
import { CacheService } from 'src/infrastructure/cache/cache.service';
import { UserListResponseDto } from '../users/dto/user-list.dto';
import type { FollowActionResponse } from './interface/follow.interface';
import { NotificationsService } from '../notifications/notifications.service';
import { BackendCacheService } from '../cache/backend-cache.service';

@Injectable()
export class FollowsService {
  constructor(
    private readonly database: DatabaseService,
    private readonly snowflake: SnowflakeService,
    private readonly cache: CacheService,
    private readonly logger: MyLoggerService,
    private readonly notificationsService: NotificationsService,
    private readonly backendCache: BackendCacheService,
  ) {}

  async followUser(
    followerId: string,
    followingId: string,
  ): Promise<FollowActionResponse> {
    this.logger.log(`User ${followerId} is following User ${followingId}`);

    if (followerId === followingId) {
      throw new Error('You cannot follow yourself');
    }

    const id = this.snowflake.generate().toString();

    const existingFollow = await this.database.follow.findUnique({
      where: {
        followerId_followingId: {
          followerId,
          followingId,
        },
      },
    });

    if (existingFollow) {
      return {
        success: true,
        message: 'Already following',
      };
    }

    await this.database.follow.create({
      data: {
        id,
        followerId,
        followingId,
      },
    });

    await this.notificationsService.createAndDispatch({
      userId: followingId,
      type: 'NEW_FOLLOWER',
      actorId: followerId,
      referenceId: null,
      message: 'started following you',
    });

    await this.backendCache.invalidateUserProfiles([followerId, followingId]);
    await this.backendCache.invalidateFollowers(followingId);
    await this.backendCache.invalidateFollowing(followerId);

    return {
      success: true,
      message: 'Followed successfully',
    };
  }

  async unfollowUser(
    followerId: string,
    followingId: string,
  ): Promise<FollowActionResponse> {
    this.logger.log(`User ${followerId} is unfollowing User ${followingId}`);

    const existingFollow = await this.database.follow.findUnique({
      where: {
        followerId_followingId: {
          followerId,
          followingId,
        },
      },
    });

    if (!existingFollow) {
      return {
        success: true,
        message: 'Not following',
      };
    }

    await this.database.follow.delete({
      where: { id: existingFollow.id },
    });

    await this.backendCache.invalidateUserProfiles([followerId, followingId]);
    await this.backendCache.invalidateFollowers(followingId);
    await this.backendCache.invalidateFollowing(followerId);

    return {
      success: true,
      message: 'Unfollowed successfully',
    };
  }

  async getFollowers(
    userId: string,
    viewerId?: string,
  ): Promise<UserListResponseDto[]> {
    const follows = await this.cache.getOrLoad({
      key: this.cache.createKey('follows:followers', { userId }),
      ttlSeconds: CACHE_TTL_SECONDS.userProfiles,
      namespaces: [this.backendCache.getFollowersNamespace(userId)],
      metricName: 'follows:followers',
      loader: () =>
        this.database.follow.findMany({
          where: { followingId: userId },
          include: {
            follower: {
              select: {
                id: true,
                handle: true,
                name: true,
                avatarUrl: true,
              },
            },
          },
          orderBy: { createdAt: 'desc' },
        }),
    });

    const viewerFollowsList = viewerId
      ? await this.database.follow.findMany({
          where: {
            followerId: viewerId,
            followingId: { in: follows.map((f) => f.follower.id) },
          },
        })
      : [];

    const followingSet = new Set(viewerFollowsList.map((f) => f.followingId));

    return follows.map((f) => ({
      id: f.follower.id,
      handle: f.follower.handle,
      name: f.follower.name,
      avatarUrl: f.follower.avatarUrl,
      isFollowing: followingSet.has(f.follower.id),
    }));
  }

  async getFollowing(
    userId: string,
    viewerId?: string,
  ): Promise<UserListResponseDto[]> {
    const follows = await this.cache.getOrLoad({
      key: this.cache.createKey('follows:following', { userId }),
      ttlSeconds: CACHE_TTL_SECONDS.userProfiles,
      namespaces: [this.backendCache.getFollowingNamespace(userId)],
      metricName: 'follows:following',
      loader: () =>
        this.database.follow.findMany({
          where: { followerId: userId },
          include: {
            following: {
              select: {
                id: true,
                handle: true,
                name: true,
                avatarUrl: true,
              },
            },
          },
          orderBy: { createdAt: 'desc' },
        }),
    });

    const viewerFollowsList = viewerId
      ? await this.database.follow.findMany({
          where: {
            followerId: viewerId,
            followingId: { in: follows.map((f) => f.following.id) },
          },
        })
      : [];

    const followingSet = new Set(viewerFollowsList.map((f) => f.followingId));

    return follows.map((f) => ({
      id: f.following.id,
      handle: f.following.handle,
      name: f.following.name,
      avatarUrl: f.following.avatarUrl,
      isFollowing: followingSet.has(f.following.id),
    }));
  }
}
