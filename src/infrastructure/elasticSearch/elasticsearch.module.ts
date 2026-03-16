import { Module } from '@nestjs/common';
import { LoggerModule } from 'src/my-logger/my-logger.module';
import { SEARCH_ENGINE_PORT } from '../search/search-engine.port';
import { ElasticsearchAdapter } from './elasticsearch.adapter';

@Module({
  imports: [LoggerModule],
  providers: [
    ElasticsearchAdapter,
    {
      provide: SEARCH_ENGINE_PORT,
      useExisting: ElasticsearchAdapter,
    },
  ],
  exports: [SEARCH_ENGINE_PORT],
})
export class InfrastructureElasticsearchModule {}
