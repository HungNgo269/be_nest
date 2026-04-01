import { Inject, Injectable } from '@nestjs/common';
import type { NotificationType } from '@prisma/client';
import { REDIS_PORT } from 'src/infrastructure/redis/redis.port';
import type { RedisPort } from 'src/infrastructure/redis/redis.port';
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
  constructor(@Inject(REDIS_PORT) private readonly redis: RedisPort) {}

  isEnabled() {
    return this.redis.isEnabled();
  }

  async incrementUnread(userId: string): Promise<number | null> {
    const unreadCount = await this.redis.incr(this.getUnreadKey(userId));
    if (unreadCount === null) {
      return null;
    }
    await this.redis.expire(this.getUnreadKey(userId), CACHE_TTL_SECONDS);
    return unreadCount;
  }

  async setUnreadCount(userId: string, count: number): Promise<void> {
    await this.redis.set(this.getUnreadKey(userId), Math.max(0, count));
    await this.redis.expire(this.getUnreadKey(userId), CACHE_TTL_SECONDS);
  }

  async getUnreadCount(userId: string): Promise<number | null> {
    const raw = await this.redis.get<number | string | null>(
      this.getUnreadKey(userId),
    );
    if (raw === null || raw === undefined) {
      return null;
    }
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : null;
  }

  async clearBuckets(userId: string): Promise<void> {
    const listKey = this.getBucketListKey(userId);
    const bucketIds = await this.redis.lrange(
      listKey,
      0,
      BUCKET_LIST_LIMIT - 1,
    );
    if (!bucketIds.length) {
      await this.redis.del(listKey);
      return;
    }

    const keys = [
      listKey,
      ...bucketIds.flatMap((bucketId) => [
        this.getBucketKey(userId, bucketId),
        this.getBucketActorsKey(userId, bucketId),
      ]),
    ];
    await this.redis.del(...keys);
  }

  async updateBucket(input: BucketUpdateInput): Promise<void> {
    const listKey = this.getBucketListKey(input.userId);
    const bucketKey = this.getBucketKey(input.userId, input.bucketId);
    const actorsKey = this.getBucketActorsKey(input.userId, input.bucketId);

    await this.redis.lrem(listKey, 0, input.bucketId);
    await this.redis.lpush(listKey, input.bucketId);
    await this.redis.ltrim(listKey, 0, BUCKET_LIST_LIMIT - 1);

    const hashInput: Record<string, string | number> = {
      type: input.type,
      referenceId: input.referenceId ?? '',
      latestAt: input.createdAtIso,
      count: await this.redis.hincrby(bucketKey, 'count', 1),
    };
    if (input.actorId) {
      hashInput.latestActorId = input.actorId;
      await this.redis.sadd(actorsKey, input.actorId);
    }
    await this.redis.hset(bucketKey, hashInput);

    await Promise.all([
      this.redis.expire(listKey, CACHE_TTL_SECONDS),
      this.redis.expire(bucketKey, CACHE_TTL_SECONDS),
      this.redis.expire(actorsKey, CACHE_TTL_SECONDS),
    ]);
  }

  async getBucketSnapshots(
    userId: string,
    limit: number,
  ): Promise<BucketSnapshot[]> {
    const bucketIds = await this.redis.lrange(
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
          this.redis.hgetall<BucketHash>(bucketKey),
          this.redis.smembers(actorsKey),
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
