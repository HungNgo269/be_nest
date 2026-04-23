import { Module } from '@nestjs/common';
import { CommentsController } from './comments.controller';
import { CommentsService } from './comments.service';
import { SnowflakeModule } from 'src/common/snowflake/snowflake.module';
import { DatabaseModule } from 'src/database/database.module';
import { LoggerModule } from 'src/my-logger/my-logger.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { BackendCacheModule } from '../cache/cache.module';

@Module({
  imports: [
    SnowflakeModule,
    DatabaseModule,
    LoggerModule,
    NotificationsModule,
    BackendCacheModule,
  ],
  controllers: [CommentsController],
  providers: [CommentsService],
})
export class CommentsModule {}
