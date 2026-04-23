import { Module } from '@nestjs/common';
import { InfrastructureRedisModule } from 'src/infrastructure/redis/redis.module';
import { CacheService } from './cache.service';
import { CacheMetricsService } from './cache-metrics.service';
import { CacheVersionService } from './cache-version.service';

@Module({
  imports: [InfrastructureRedisModule],
  providers: [CacheVersionService, CacheMetricsService, CacheService],
  exports: [CacheVersionService, CacheMetricsService, CacheService],
})
export class InfrastructureCacheModule {}
