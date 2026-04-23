import { Module } from '@nestjs/common';
import { FollowsService } from './follows.service';
import { FollowsController } from './follows.controller';
import { DatabaseModule } from '../../database/database.module';
import { SnowflakeModule } from '../../common/snowflake/snowflake.module';
import { LoggerModule } from '../../my-logger/my-logger.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { BackendCacheModule } from '../cache/cache.module';

@Module({
  imports: [
    DatabaseModule,
    SnowflakeModule,
    LoggerModule,
    NotificationsModule,
    BackendCacheModule,
  ],
  controllers: [FollowsController],
  providers: [FollowsService],
  exports: [FollowsService],
})
export class FollowsModule {}
