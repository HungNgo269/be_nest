import { Module } from '@nestjs/common';
import { InfrastructureElasticsearchModule } from 'src/infrastructure/elasticSearch/elasticsearch.module';
import { DatabaseModule } from 'src/database/database.module';
import { LoggerModule } from 'src/my-logger/my-logger.module';
import { SearchSyncService } from './search-sync.service';
import { SearchSyncWorkerService } from './search-sync.worker';

@Module({
  imports: [DatabaseModule, InfrastructureElasticsearchModule, LoggerModule],
  providers: [SearchSyncService, SearchSyncWorkerService],
  exports: [SearchSyncService],
})
export class SearchSyncModule {}
