import { Injectable } from '@nestjs/common';
import { Redis } from '@upstash/redis';
import { MyLoggerService } from 'src/my-logger/my-logger.service';
import { RedisPort } from './redis.port';

@Injectable()
export class UpstashRedisAdapter implements RedisPort {
  private readonly client: Redis | null;

  constructor(private readonly logger: MyLoggerService) {
    this.logger.setContext(UpstashRedisAdapter.name);

    const url = process.env.UPSTASH_REDIS_REST_URL;
    const token = process.env.UPSTASH_REDIS_REST_TOKEN;
    if (!url || !token) {
      this.client = null;
      this.logger.warn(
        'Upstash Redis is not configured. Notifications cache will fallback to DB-only mode.',
      );
      return;
    }

    this.client = new Redis({ url, token });
  }

  isEnabled() {
    return this.client !== null;
  }

  async incr(key: string) {
    if (!this.client) return null;
    const result = await this.client.incr(key);
    return Number(result);
  }

  async del(...keys: string[]) {
    if (!this.client || !keys.length) return 0;
    const result = await this.client.del(...keys);
    return Number(result);
  }

  async expire(key: string, ttlSeconds: number) {
    if (!this.client) return;
    await this.client.expire(key, ttlSeconds);
  }

  async set(key: string, value: string | number) {
    if (!this.client) return;
    await this.client.set(key, value);
  }

  async get<T>(key: string) {
    if (!this.client) return null;
    return this.client.get<T | string | null>(key) as Promise<T | null>;
  }

  async lrem(key: string, count: number, value: string) {
    if (!this.client) return;
    await this.client.lrem(key, count, value);
  }

  async lpush(key: string, value: string) {
    if (!this.client) return;
    await this.client.lpush(key, value);
  }

  async ltrim(key: string, start: number, stop: number) {
    if (!this.client) return;
    await this.client.ltrim(key, start, stop);
  }

  async hincrby(key: string, field: string, increment: number) {
    if (!this.client) return 0;
    const result = await this.client.hincrby(key, field, increment);
    return Number(result);
  }

  async hset(key: string, value: Record<string, string | number>) {
    if (!this.client) return;
    await this.client.hset(key, value);
  }

  async sadd(key: string, value: string) {
    if (!this.client) return;
    await this.client.sadd(key, value);
  }

  async lrange(key: string, start: number, stop: number): Promise<string[]> {
    if (!this.client) return [];
    const values = await this.client.lrange(key, start, stop);
    if (!Array.isArray(values)) {
      return [];
    }
    return values.reduce<string[]>((acc, value) => {
      if (typeof value === 'string') {
        acc.push(value);
      }
      return acc;
    }, []);
  }

  async hgetall<T extends Record<string, unknown>>(key: string) {
    if (!this.client) return null;
    return this.client.hgetall<T>(key);
  }

  async smembers(key: string) {
    if (!this.client) return [];
    const values = await this.client.smembers<string[]>(key);
    return Array.isArray(values) ? values : [];
  }
}
