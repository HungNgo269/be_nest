import { Module } from '@nestjs/common';
import { LoggerModule } from 'src/my-logger/my-logger.module';
import { ElasticsearchModule } from '../elasticsearch/elasticsearch.module';
import { SearchController } from './search.controller';
import { SearchService } from './search.service';

@Module({
  imports: [ElasticsearchModule, LoggerModule],
  controllers: [SearchController],
  providers: [SearchService],
})
export class SearchModule {}
