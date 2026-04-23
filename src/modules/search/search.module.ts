import { Module } from '@nestjs/common';
import { InfrastructureElasticsearchModule } from 'src/infrastructure/elasticSearch/elasticsearch.module';
import { LoggerModule } from 'src/my-logger/my-logger.module';
import { SearchController } from './search.controller';
import { SearchService } from './search.service';
import { BackendCacheModule } from '../cache/cache.module';

@Module({
  imports: [InfrastructureElasticsearchModule, LoggerModule, BackendCacheModule],
  controllers: [SearchController],
  providers: [SearchService],
})
export class SearchModule {}
