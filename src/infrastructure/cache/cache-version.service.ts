import { Inject, Injectable } from '@nestjs/common';
import { REDIS_PORT } from 'src/infrastructure/redis/redis.port';
import type { RedisPort } from 'src/infrastructure/redis/redis.port';
import {
  CACHE_VERSION_PREFIX,
  DEFAULT_CACHE_NAMESPACE_VERSION,
} from './cache.constants';
import { CacheMetricsService } from './cache-metrics.service';

@Injectable()
export class CacheVersionService {
  constructor(
    @Inject(REDIS_PORT) private readonly redis: RedisPort,
    private readonly metrics: CacheMetricsService,
  ) {}

  isEnabled(): boolean {
    return this.redis.isEnabled() && process.env.CACHE_DISABLED !== 'true';
  }

  async getVersion(namespace: string): Promise<number> {
    if (!this.isEnabled()) {
      return DEFAULT_CACHE_NAMESPACE_VERSION;
    }

    const raw = await this.redis.get<number | string>(this.getKey(namespace));
    const value = Number(raw);
    return Number.isFinite(value) ? value : DEFAULT_CACHE_NAMESPACE_VERSION;
  }

  async getVersions(namespaces: string[]): Promise<number[]> {
    return Promise.all(namespaces.map((namespace) => this.getVersion(namespace)));
  }

  async bump(namespace: string): Promise<number> {
    if (!this.isEnabled()) {
      return DEFAULT_CACHE_NAMESPACE_VERSION;
    }

    return this.redis.incr(this.getKey(namespace)).then((value) => value ?? 0);
  }

  async bumpMany(namespaces: Iterable<string>): Promise<void> {
    if (!this.isEnabled()) {
      return;
    }

    const uniqueNamespaces = [...new Set(namespaces)];
    uniqueNamespaces.forEach((namespace) =>
      this.metrics.record(`invalidate:${namespace}`, 'invalidate'),
    );
    await Promise.all(uniqueNamespaces.map((namespace) => this.bump(namespace)));
  }

  private getKey(namespace: string): string {
    return `${CACHE_VERSION_PREFIX}:${namespace}`;
  }
}
