import { Global, Module } from '@nestjs/common';
import { LoggerModule } from 'src/my-logger/my-logger.module';
import { ElasticsearchService } from './elasticsearch.service';

@Global()
@Module({
  imports: [LoggerModule],
  providers: [ElasticsearchService],
  exports: [ElasticsearchService],
})
export class ElasticsearchModule {}
