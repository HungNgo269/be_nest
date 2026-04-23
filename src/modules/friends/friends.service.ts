import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { SnowflakeService } from '../../common/snowflake/snowflake.service';
import { MyLoggerService } from '../../my-logger/my-logger.service';
import { CACHE_TTL_SECONDS } from 'src/infrastructure/cache/cache.constants';
import { CacheService } from 'src/infrastructure/cache/cache.service';
import { UserListResponseDto } from '../users/dto/user-list.dto';
import {
  FriendshipStatus,
  FriendRequestUser,
  FriendActionResponse,
  FriendshipStatusResponse,
} from './interface/friend.interface';
import { NotificationsService } from '../notifications/notifications.service';
import { BackendCacheService } from '../cache/backend-cache.service';

@Injectable()
export class FriendsService {
  constructor(
    private readonly database: DatabaseService,
    private readonly snowflake: SnowflakeService,
    private readonly cache: CacheService,
    private readonly logger: MyLoggerService,
    private readonly notificationsService: NotificationsService,
    private readonly backendCache: BackendCacheService,
  ) {}

  async getFriends(
    userId: string,
    viewerId?: string,
  ): Promise<UserListResponseDto[]> {
    const friendships = await this.cache.getOrLoad({
      key: this.cache.createKey('friends:list', { userId }),
      ttlSeconds: CACHE_TTL_SECONDS.userProfiles,
      namespaces: [this.backendCache.getFriendsNamespace(userId)],
      metricName: 'friends:list',
      loader: () =>
        this.database.friendship.findMany({
          where: {
            status: 'ACCEPTED',
            OR: [{ senderId: userId }, { receiverId: userId }],
          },
          include: {
            sender: {
              select: { id: true, handle: true, name: true, avatarUrl: true },
            },
            receiver: {
              select: { id: true, handle: true, name: true, avatarUrl: true },
            },
          },
          orderBy: { createdAt: 'desc' },
        }),
    });

    const friendIds = friendships.map((f) =>
      f.senderId === userId ? f.receiverId : f.senderId,
    );

    const viewerFollowsList = viewerId
      ? await this.database.follow.findMany({
          where: {
            followerId: viewerId,
            followingId: { in: friendIds },
          },
        })
      : [];

    const followingSet = new Set(viewerFollowsList.map((f) => f.followingId));

    return friendships.map((f) => {
      const friend = f.senderId === userId ? f.receiver : f.sender;
      return {
        id: friend.id,
        handle: friend.handle,
        name: friend.name,
        avatarUrl: friend.avatarUrl,
        isFollowing: followingSet.has(friend.id),
      };
    });
  }

  async getFriendshipStatus(
    userId: string,
    targetId: string,
  ): Promise<FriendshipStatusResponse> {
    if (userId === targetId) return { status: 'NONE' };

    const friendship = await this.database.friendship.findFirst({
      where: {
        OR: [
          { senderId: userId, receiverId: targetId },
          { senderId: targetId, receiverId: userId },
        ],
      },
    });

    if (!friendship) return { status: 'NONE' };

    if (friendship.status === 'ACCEPTED') return { status: 'ACCEPTED' };
    if (friendship.status === 'PENDING') {
      const status: FriendshipStatus =
        friendship.senderId === userId ? 'PENDING_SENT' : 'PENDING_RECEIVED';
      return { status };
    }
    return { status: 'NONE' };
  }

  async sendFriendRequest(
    senderId: string,
    receiverId: string,
  ): Promise<FriendActionResponse> {
    this.logger.log(`User ${senderId} sending friend request to ${receiverId}`);

    if (senderId === receiverId) {
      throw new BadRequestException(
        'You cannot send a friend request to yourself',
      );
    }

    const existing = await this.database.friendship.findFirst({
      where: {
        OR: [
          { senderId, receiverId },
          { senderId: receiverId, receiverId: senderId },
        ],
      },
    });

    if (existing) {
      if (existing.status === 'ACCEPTED') {
        throw new BadRequestException('Already friends');
      }
      if (existing.status === 'PENDING') {
        throw new BadRequestException('Friend request already pending');
      }
      // DECLINED — allow re-sending by updating
      await this.database.friendship.update({
        where: { id: existing.id },
        data: { status: 'PENDING', senderId, receiverId },
      });
      await this.backendCache.invalidateUserProfiles([senderId, receiverId]);
      await this.backendCache.invalidatePendingFriendRequests(senderId);
      await this.backendCache.invalidatePendingFriendRequests(receiverId);
      return {
        success: true,
        message: 'Friend request sent',
      };
    }

    const id = this.snowflake.generate().toString();
    await this.database.friendship.create({
      data: { id, senderId, receiverId, status: 'PENDING' },
    });

    await this.notificationsService.createAndDispatch({
      userId: receiverId,
      type: 'FRIEND_REQUEST',
      actorId: senderId,
      referenceId: null,
      message: 'sent you a friend request',
    });

    await this.backendCache.invalidateUserProfiles([senderId, receiverId]);
    await this.backendCache.invalidatePendingFriendRequests(senderId);
    await this.backendCache.invalidatePendingFriendRequests(receiverId);

    return {
      success: true,
      message: 'Friend request sent',
    };
  }

  async cancelFriendRequest(
    senderId: string,
    receiverId: string,
  ): Promise<FriendActionResponse> {
    this.logger.log(
      `User ${senderId} cancelling friend request to ${receiverId}`,
    );

    const friendship = await this.database.friendship.findFirst({
      where: { senderId, receiverId, status: 'PENDING' },
    });

    if (!friendship) {
      throw new NotFoundException('No pending friend request found');
    }

    await this.database.friendship.delete({ where: { id: friendship.id } });
    await this.backendCache.invalidateUserProfiles([senderId, receiverId]);
    await this.backendCache.invalidatePendingFriendRequests(senderId);
    await this.backendCache.invalidatePendingFriendRequests(receiverId);
    return {
      success: true,
      message: 'Friend request cancelled',
    };
  }

  async acceptFriendRequest(
    receiverId: string,
    senderId: string,
  ): Promise<FriendActionResponse> {
    this.logger.log(
      `User ${receiverId} accepting friend request from ${senderId}`,
    );

    const friendship = await this.database.friendship.findFirst({
      where: { senderId, receiverId, status: 'PENDING' },
    });

    if (!friendship) {
      throw new NotFoundException('No pending friend request found');
    }

    await this.database.friendship.update({
      where: { id: friendship.id },
      data: { status: 'ACCEPTED' },
    });

    await this.notificationsService.createAndDispatch({
      userId: senderId,
      type: 'FRIEND_ACCEPTED',
      actorId: receiverId,
      referenceId: null,
      message: 'accepted your friend request',
    });

    await this.backendCache.invalidateUserProfiles([receiverId, senderId]);
    await this.backendCache.invalidateFriends(receiverId);
    await this.backendCache.invalidateFriends(senderId);
    await this.backendCache.invalidatePendingFriendRequests(receiverId);
    await this.backendCache.invalidatePendingFriendRequests(senderId);

    return {
      success: true,
      message: 'Friend request accepted',
    };
  }

  async declineFriendRequest(
    receiverId: string,
    senderId: string,
  ): Promise<FriendActionResponse> {
    this.logger.log(
      `User ${receiverId} declining friend request from ${senderId}`,
    );

    const friendship = await this.database.friendship.findFirst({
      where: { senderId, receiverId, status: 'PENDING' },
    });

    if (!friendship) {
      throw new NotFoundException('No pending friend request found');
    }

    await this.database.friendship.update({
      where: { id: friendship.id },
      data: { status: 'DECLINED' },
    });

    await this.backendCache.invalidateUserProfiles([receiverId, senderId]);
    await this.backendCache.invalidatePendingFriendRequests(receiverId);
    await this.backendCache.invalidatePendingFriendRequests(senderId);

    return {
      success: true,
      message: 'Friend request declined',
    };
  }

  async removeFriend(
    userId: string,
    friendId: string,
  ): Promise<FriendActionResponse> {
    this.logger.log(`User ${userId} removing friend ${friendId}`);

    const friendship = await this.database.friendship.findFirst({
      where: {
        status: 'ACCEPTED',
        OR: [
          { senderId: userId, receiverId: friendId },
          { senderId: friendId, receiverId: userId },
        ],
      },
    });

    if (!friendship) {
      throw new NotFoundException('Friendship not found');
    }

    await this.database.friendship.delete({ where: { id: friendship.id } });
    await this.backendCache.invalidateUserProfiles([userId, friendId]);
    await this.backendCache.invalidateFriends(userId);
    await this.backendCache.invalidateFriends(friendId);
    return {
      success: true,
      message: 'Friend removed',
    };
  }

  async getPendingRequests(userId: string): Promise<FriendRequestUser[]> {
    const friendships = await this.cache.getOrLoad({
      key: this.cache.createKey('friends:pending', { userId }),
      ttlSeconds: CACHE_TTL_SECONDS.userProfiles,
      namespaces: [this.backendCache.getPendingFriendRequestsNamespace(userId)],
      metricName: 'friends:pending',
      loader: () =>
        this.database.friendship.findMany({
          where: {
            status: 'PENDING',
            OR: [{ senderId: userId }, { receiverId: userId }],
          },
          include: {
            sender: {
              select: { id: true, name: true, handle: true, avatarUrl: true },
            },
            receiver: {
              select: { id: true, name: true, handle: true, avatarUrl: true },
            },
          },
          orderBy: { createdAt: 'desc' },
        }),
    });

    return friendships.map((f) => {
      const isIncoming = f.receiverId === userId;
      const other = isIncoming ? f.sender : f.receiver;
      return {
        id: other.id,
        name: other.name,
        handle: other.handle,
        avatarUrl: other.avatarUrl,
        direction: isIncoming ? 'incoming' : 'outgoing',
        requestId: f.id,
      };
    });
  }
}
