export const REDIS_PORT = Symbol('REDIS_PORT');

export interface RedisPort {
  isEnabled(): boolean;
  incr(key: string): Promise<number | null>;
  del(...keys: string[]): Promise<number>;
  expire(key: string, ttlSeconds: number): Promise<void>;
  set(key: string, value: string | number): Promise<void>;
  get<T>(key: string): Promise<T | null>;
  lrem(key: string, count: number, value: string): Promise<void>;
  lpush(key: string, value: string): Promise<void>;
  ltrim(key: string, start: number, stop: number): Promise<void>;
  hincrby(key: string, field: string, increment: number): Promise<number>;
  hset(key: string, value: Record<string, string | number>): Promise<void>;
  sadd(key: string, value: string): Promise<void>;
  lrange(key: string, start: number, stop: number): Promise<string[]>;
  hgetall<T extends Record<string, unknown>>(key: string): Promise<T | null>;
  smembers(key: string): Promise<string[]>;
}
