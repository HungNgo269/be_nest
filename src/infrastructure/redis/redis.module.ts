import { Module } from '@nestjs/common';
import { LoggerModule } from 'src/my-logger/my-logger.module';
import { REDIS_PORT } from './redis.port';
import { UpstashRedisAdapter } from './upstash-redis.adapter';

@Module({
  imports: [LoggerModule],
  providers: [
    UpstashRedisAdapter,
    {
      provide: REDIS_PORT,
      useExisting: UpstashRedisAdapter,
    },
  ],
  exports: [REDIS_PORT],
})
export class InfrastructureRedisModule {}
