import { Module } from '@nestjs/common';
import { InfrastructureCacheModule } from 'src/infrastructure/cache/cache.module';
import { BackendCacheService } from './backend-cache.service';

@Module({
  imports: [InfrastructureCacheModule],
  providers: [BackendCacheService],
  exports: [InfrastructureCacheModule, BackendCacheService],
})
export class BackendCacheModule {}
