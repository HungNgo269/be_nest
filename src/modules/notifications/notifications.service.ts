import { Injectable } from '@nestjs/common';
import { NotificationType } from '@prisma/client';
import { SnowflakeService } from 'src/common/snowflake/snowflake.service';
import { DatabaseService } from 'src/database/database.service';
import { MyLoggerService } from 'src/my-logger/my-logger.service';
import type {
  CreateNotificationEventInput,
  NotificationSummaryItem,
} from './interface/notification-event.interface';
import { NotificationsCacheService } from './notifications.cache.service';
import { DEFAULT_BUCKET_REFERENCE } from './constants/notifications-cache.constants';
import { NotificationsGateway } from './notifications.gateway';

type BucketAggregate = {
  type: NotificationType;
  referenceId: string | null;
  latestAt: string;
  latestActorId: string | null;
  unreadEvents: number;
  actorIds: Set<string>;
};

@Injectable()
export class NotificationsService {
  constructor(
    private readonly database: DatabaseService,
    private readonly snowflake: SnowflakeService,
    private readonly logger: MyLoggerService,
    private readonly cache: NotificationsCacheService,
    private readonly gateway: NotificationsGateway,
  ) {
    this.logger.setContext(NotificationsService.name);
  }

  async createAndDispatch(input: CreateNotificationEventInput) {
    const createdAt = new Date();
    const notification = await this.database.notification.create({
      data: {
        id: this.snowflake.generate().toString(),
        userId: input.userId,
        type: input.type,
        actorId: input.actorId ?? null,
        referenceId: input.referenceId ?? null,
        message: input.message,
        createdAt,
      },
    });

    const bucketId = this.toBucketId(input.type, input.referenceId ?? null);
    await this.cache.updateBucket({
      userId: input.userId,
      bucketId,
      type: input.type,
      referenceId: input.referenceId ?? null,
      actorId: input.actorId ?? null,
      createdAtIso: createdAt.toISOString(),
    });

    const cachedUnread = await this.cache.incrementUnread(input.userId);
    const unreadCount =
      cachedUnread ??
      (await this.database.notification.count({
        where: { userId: input.userId, isRead: false },
      }));

    this.gateway.emitUnreadCount(input.userId, unreadCount);
    return notification;
  }

  async getUnreadCount(userId: string) {
    const cachedUnread = await this.cache.getUnreadCount(userId);
    if (cachedUnread !== null) {
      return { unreadCount: cachedUnread };
    }

    const unreadCount = await this.database.notification.count({
      where: { userId, isRead: false },
    });
    if (this.cache.isEnabled()) {
      await this.cache.setUnreadCount(userId, unreadCount);
    }
    return { unreadCount };
  }

  async getNotificationSummary(
    userId: string,
    limit: number,
  ): Promise<NotificationSummaryItem[]> {
    const cacheSnapshots = await this.cache.getBucketSnapshots(userId, limit);
    if (cacheSnapshots.length > 0) {
      const actorIds = Array.from(
        new Set(
          cacheSnapshots.flatMap((bucket) => [
            ...(bucket.latestActorId ? [bucket.latestActorId] : []),
            ...bucket.actorIds,
          ]),
        ),
      );
      const actorMap = await this.getActorMap(actorIds);

      return cacheSnapshots
        .map((bucket) =>
          this.toSummaryItem({
            bucketId: bucket.bucketId,
            type: bucket.type,
            referenceId: bucket.referenceId,
            latestAt: bucket.latestAt,
            latestActorId: bucket.latestActorId,
            unreadEvents: bucket.unreadEvents,
            actorIds: new Set(bucket.actorIds),
            actorMap,
          }),
        )
        .slice(0, limit);
    }

    const notifications = await this.database.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    if (!notifications.length) {
      return [];
    }

    const grouped = new Map<string, BucketAggregate>();
    for (const item of notifications) {
      const bucketId = this.toBucketId(item.type, item.referenceId);
      const current = grouped.get(bucketId);
      if (!current) {
        grouped.set(bucketId, {
          type: item.type,
          referenceId: item.referenceId,
          latestAt: item.createdAt.toISOString(),
          latestActorId: item.actorId,
          unreadEvents: 1,
          actorIds: new Set(item.actorId ? [item.actorId] : []),
        });
        continue;
      }

      current.unreadEvents += 1;
      if (item.actorId) {
        current.actorIds.add(item.actorId);
      }
    }

    const actorIds = Array.from(
      new Set(
        Array.from(grouped.values()).flatMap((bucket) => [
          ...(bucket.latestActorId ? [bucket.latestActorId] : []),
          ...Array.from(bucket.actorIds),
        ]),
      ),
    );
    const actorMap = await this.getActorMap(actorIds);

    return Array.from(grouped.entries())
      .map(([bucketId, bucket]) =>
        this.toSummaryItem({
          bucketId,
          type: bucket.type,
          referenceId: bucket.referenceId,
          latestAt: bucket.latestAt,
          latestActorId: bucket.latestActorId,
          unreadEvents: bucket.unreadEvents,
          actorIds: bucket.actorIds,
          actorMap,
        }),
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, limit);
  }

  async markAllAsRead(userId: string) {
    await this.database.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true },
    });
    await this.cache.setUnreadCount(userId, 0);
    this.gateway.emitUnreadCount(userId, 0);
    return { success: true };
  }

  private async getActorMap(actorIds: string[]) {
    if (!actorIds.length) {
      return new Map<string, string>();
    }
    const users = await this.database.user.findMany({
      where: { id: { in: actorIds } },
      select: { id: true, name: true, handle: true },
    });
    return new Map(
      users.map((user) => [
        user.id,
        user.handle ? `@${user.handle}` : user.name,
      ]),
    );
  }

  private toSummaryItem(params: {
    bucketId: string;
    type: NotificationType;
    referenceId: string | null;
    latestAt: string;
    latestActorId: string | null;
    unreadEvents: number;
    actorIds: Set<string>;
    actorMap: Map<string, string>;
  }): NotificationSummaryItem {
    const leadActorName = params.latestActorId
      ? (params.actorMap.get(params.latestActorId) ?? 'Someone')
      : 'Someone';
    const uniqueActors = Math.max(
      params.actorIds.size,
      params.latestActorId ? 1 : 0,
    );
    const others = Math.max(uniqueActors - 1, 0);
    const suffix = others > 0 ? ` + ${others} others` : '';

    let title = `${leadActorName} sent an update`;
    if (params.type === NotificationType.LIKE) {
      title = `${leadActorName} liked your post${suffix}`;
    } else if (params.type === NotificationType.COMMENT) {
      title = `${leadActorName} commented on your post${suffix}`;
    } else if (params.type === NotificationType.FRIEND_REQUEST) {
      title = `${leadActorName} sent you a friend request${suffix}`;
    } else if (params.type === NotificationType.NEW_FOLLOWER) {
      title = `${leadActorName} followed you${suffix}`;
    } else if (params.type === NotificationType.FRIEND_ACCEPTED) {
      title = `${leadActorName} accepted your friend request${suffix}`;
    } else if (params.type === NotificationType.NEW_MESSAGE) {
      title = `${leadActorName} sent a message${suffix}`;
    }

    return {
      id: params.bucketId,
      bucketId: params.bucketId,
      type: params.type,
      title,
      createdAt: params.latestAt,
      unreadEvents: params.unreadEvents,
      uniqueActors,
      referenceId: params.referenceId,
    };
  }

  private toBucketId(type: NotificationType, referenceId: string | null) {
    const ref = referenceId?.trim()
      ? referenceId.trim()
      : DEFAULT_BUCKET_REFERENCE;
    return `${type}:${ref}`;
  }
}
