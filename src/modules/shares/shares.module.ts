import { Module } from '@nestjs/common';
import { SnowflakeModule } from 'src/common/snowflake/snowflake.module';
import { DatabaseModule } from 'src/database/database.module';
import { LoggerModule } from 'src/my-logger/my-logger.module';
import { SharesController } from './shares.controller';
import { SharesService } from './shares.service';

@Module({
  imports: [SnowflakeModule, DatabaseModule, LoggerModule],
  controllers: [SharesController],
  providers: [SharesService],
})
export class SharesModule {}
