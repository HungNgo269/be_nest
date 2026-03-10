import { Injectable } from '@nestjs/common';
import { Redis } from '@upstash/redis';
import { MyLoggerService } from 'src/my-logger/my-logger.service';

@Injectable()
export class RedisService {
  private readonly client: Redis | null;

  constructor(private readonly logger: MyLoggerService) {
    this.logger.setContext(RedisService.name);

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

  getClient(): Redis | null {
    return this.client;
  }

  isEnabled(): boolean {
    return this.client !== null;
  }
}
