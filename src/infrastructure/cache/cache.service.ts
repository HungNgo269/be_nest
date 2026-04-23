import { Inject, Injectable } from '@nestjs/common';
import { REDIS_PORT } from 'src/infrastructure/redis/redis.port';
import type { RedisPort } from 'src/infrastructure/redis/redis.port';
import { CACHE_KEY_PREFIX } from './cache.constants';
import { CacheMetricsService } from './cache-metrics.service';
import { CacheVersionService } from './cache-version.service';
import { parseCachedValue, stableSerialize } from './cache.utils';

interface CacheQueryOptions<T> {
  key: string;
  ttlSeconds: number;
  namespaces?: string[];
  metricName?: string;
  loader: () => Promise<T>;
}

@Injectable()
export class CacheService {
  constructor(
    @Inject(REDIS_PORT) private readonly redis: RedisPort,
    private readonly cacheVersionService: CacheVersionService,
    private readonly metrics: CacheMetricsService,
  ) {}

  isEnabled(): boolean {
    return this.redis.isEnabled() && process.env.CACHE_DISABLED !== 'true';
  }

  async getOrLoad<T>(options: CacheQueryOptions<T>): Promise<T> {
    const metricName = options.metricName ?? options.key.split(':')[0] ?? 'cache';

    if (!this.isEnabled()) {
      this.metrics.record(metricName, 'bypass');
      return options.loader();
    }

    const cacheKey = await this.buildCacheKey(
      options.key,
      options.namespaces ?? [],
    );
    const cached = await this.redis.get<string>(cacheKey);

    if (typeof cached === 'string') {
      try {
        this.metrics.record(metricName, 'hit');
        return parseCachedValue<T>(cached);
      } catch {
        await this.redis.del(cacheKey);
      }
    }

    this.metrics.record(metricName, 'miss');
    const value = await options.loader();
    await this.redis.set(cacheKey, JSON.stringify(value));
    await this.redis.expire(cacheKey, options.ttlSeconds);
    this.metrics.record(metricName, 'write');

    return value;
  }

  createKey(scope: string, input?: unknown): string {
    if (input === undefined) {
      return scope;
    }

    return `${scope}:${stableSerialize(input)}`;
  }

  async invalidate(namespaces: Iterable<string>): Promise<void> {
    await this.cacheVersionService.bumpMany(namespaces);
  }

  private async buildCacheKey(
    key: string,
    namespaces: string[],
  ): Promise<string> {
    if (!namespaces.length) {
      return `${CACHE_KEY_PREFIX}:${key}`;
    }

    const versions = await this.cacheVersionService.getVersions(namespaces);
    const versionSuffix = namespaces
      .map((namespace, index) => `${namespace}=${versions[index] ?? 0}`)
      .join('|');

    return `${CACHE_KEY_PREFIX}:${key}:v:${versionSuffix}`;
  }
}
