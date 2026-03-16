import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { SnowflakeModule } from 'src/common/snowflake/snowflake.module';
import { DatabaseModule } from 'src/database/database.module';
import { InfrastructureRedisModule } from 'src/infrastructure/redis/redis.module';
import { LoggerModule } from 'src/my-logger/my-logger.module';
import { NotificationsCacheService } from './notifications.cache.service';
import { NotificationsController } from './notifications.controller';
import { NotificationsGateway } from './notifications.gateway';
import { NotificationsService } from './notifications.service';

@Module({
  imports: [
    DatabaseModule,
    SnowflakeModule,
    InfrastructureRedisModule,
    LoggerModule,
    JwtModule.register({}),
  ],
  controllers: [NotificationsController],
  providers: [
    NotificationsCacheService,
    NotificationsGateway,
    NotificationsService,
  ],
  exports: [NotificationsService],
})
export class NotificationsModule {}
