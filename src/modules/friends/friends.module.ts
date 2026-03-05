import { Module } from '@nestjs/common';
import { FriendsService } from './friends.service';
import { FriendsController } from './friends.controller';
import { DatabaseModule } from '../../database/database.module';
import { SnowflakeModule } from '../../common/snowflake/snowflake.module';
import { LoggerModule } from '../../my-logger/my-logger.module';

@Module({
  imports: [DatabaseModule, SnowflakeModule, LoggerModule],
  controllers: [FriendsController],
  providers: [FriendsService],
  exports: [FriendsService],
})
export class FriendsModule {}
