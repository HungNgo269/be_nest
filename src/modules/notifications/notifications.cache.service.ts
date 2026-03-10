import { Injectable } from '@nestjs/common';
import type { NotificationType } from '@prisma/client';
import { RedisService } from 'src/modules/redis/redis.service';
import {
  BUCKET_LIST_LIMIT,
  CACHE_TTL_SECONDS,
} from './constants/notifications-cache.constants';
import {
  BucketHash,
  BucketSnapshot,
  BucketUpdateInput,
} from './interface/notification.interface';

@Injectable()
export class NotificationsCacheService {
  constructor(private readonly redisService: RedisService) {}

  isEnabled() {
    return this.redisService.isEnabled();
  }

  async incrementUnread(userId: string): Promise<number | null> {
    const redis = this.redisService.getClient();
    if (!redis) {
      return null;
    }
    const unreadCount = await redis.incr(this.getUnreadKey(userId));
    await redis.expire(this.getUnreadKey(userId), CACHE_TTL_SECONDS);
    return Number(unreadCount);
  }

  async setUnreadCount(userId: string, count: number): Promise<void> {
    const redis = this.redisService.getClient();
    if (!redis) {
      return;
    }
    await redis.set(this.getUnreadKey(userId), Math.max(0, count));
    await redis.expire(this.getUnreadKey(userId), CACHE_TTL_SECONDS);
  }

  async getUnreadCount(userId: string): Promise<number | null> {
    const redis = this.redisService.getClient();
    if (!redis) {
      return null;
    }
    const raw = await redis.get<number | string | null>(
      this.getUnreadKey(userId),
    );
    if (raw === null || raw === undefined) {
      return null;
    }
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : null;
  }

  async updateBucket(input: BucketUpdateInput): Promise<void> {
    const redis = this.redisService.getClient();
    if (!redis) {
      return;
    }
    const listKey = this.getBucketListKey(input.userId);
    const bucketKey = this.getBucketKey(input.userId, input.bucketId);
    const actorsKey = this.getBucketActorsKey(input.userId, input.bucketId);

    await redis.lrem(listKey, 0, input.bucketId);
    await redis.lpush(listKey, input.bucketId);
    await redis.ltrim(listKey, 0, BUCKET_LIST_LIMIT - 1);

    const hashInput: Record<string, string | number> = {
      type: input.type,
      referenceId: input.referenceId ?? '',
      latestAt: input.createdAtIso,
      count: await redis.hincrby(bucketKey, 'count', 1), //(key, field, n)Tăng một field trong Hash lên n
    };
    if (input.actorId) {
      hashInput.latestActorId = input.actorId;
      await redis.sadd(actorsKey, input.actorId);
    }
    await redis.hset(bucketKey, hashInput);

    await Promise.all([
      redis.expire(listKey, CACHE_TTL_SECONDS),
      redis.expire(bucketKey, CACHE_TTL_SECONDS),
      redis.expire(actorsKey, CACHE_TTL_SECONDS),
    ]);
  }

  async getBucketSnapshots(
    userId: string,
    limit: number,
  ): Promise<BucketSnapshot[]> {
    const redis = this.redisService.getClient();
    if (!redis) {
      return [];
    }
    const bucketIds = await redis.lrange(
      this.getBucketListKey(userId),
      0,
      Math.max(limit - 1, 0),
    );
    if (!bucketIds.length) {
      return [];
    }

    const snapshots = await Promise.all(
      bucketIds.map(async (bucketId) => {
        const bucketKey = this.getBucketKey(userId, bucketId);
        const actorsKey = this.getBucketActorsKey(userId, bucketId);
        const [hash, actorIds] = await Promise.all([
          redis.hgetall<BucketHash>(bucketKey),
          redis.smembers(actorsKey),
        ]);
        if (!hash?.type || !hash.latestAt) {
          return null;
        }

        return {
          bucketId,
          type: hash.type as NotificationType,
          referenceId: hash.referenceId ? hash.referenceId : null,
          latestActorId: hash.latestActorId ? hash.latestActorId : null,
          latestAt: hash.latestAt,
          unreadEvents: Number(hash.count ?? 1),
          actorIds: actorIds ?? [],
        } satisfies BucketSnapshot;
      }),
    );

    return snapshots.filter((value): value is BucketSnapshot => Boolean(value));
  }

  private getUnreadKey(userId: string) {
    return `notif:unread:${userId}`;
  }

  private getBucketListKey(userId: string) {
    return `notif:buckets:${userId}`;
  }

  private getBucketKey(userId: string, bucketId: string) {
    return `notif:bucket:${userId}:${bucketId}`;
  }

  private getBucketActorsKey(userId: string, bucketId: string) {
    return `notif:bucket:${userId}:${bucketId}:actors`;
  }
}
