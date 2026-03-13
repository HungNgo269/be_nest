import { Module } from '@nestjs/common';
import { PostsController } from './posts.controller';
import { PostsService } from './posts.service';
import { SnowflakeModule } from 'src/common/snowflake/snowflake.module';
import { DatabaseModule } from 'src/database/database.module';
import { LoggerModule } from 'src/my-logger/my-logger.module';
import { StorageModule } from '../storage/storage.module';
import { ElasticsearchModule } from '../elasticsearch/elasticsearch.module';

@Module({
  imports: [
    SnowflakeModule,
    DatabaseModule,
    LoggerModule,
    StorageModule,
    ElasticsearchModule,
  ],
  controllers: [PostsController],
  providers: [PostsService],
})
export class PostsModule {}
