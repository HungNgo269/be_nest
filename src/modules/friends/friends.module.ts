import { Module } from '@nestjs/common';
import { FriendsService } from './friends.service';
import { FriendsController } from './friends.controller';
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
  controllers: [FriendsController],
  providers: [FriendsService],
  exports: [FriendsService],
})
export class FriendsModule {}
