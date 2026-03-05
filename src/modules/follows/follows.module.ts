import { Module } from '@nestjs/common';
import { FollowsService } from './follows.service';
import { FollowsController } from './follows.controller';
import { DatabaseModule } from '../../database/database.module';
import { SnowflakeModule } from '../../common/snowflake/snowflake.module';
import { LoggerModule } from '../../my-logger/my-logger.module';

@Module({
  imports: [DatabaseModule, SnowflakeModule, LoggerModule],
  controllers: [FollowsController],
  providers: [FollowsService],
  exports: [FollowsService],
})
export class FollowsModule {}
