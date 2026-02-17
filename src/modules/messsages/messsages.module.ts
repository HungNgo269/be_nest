import { Module } from '@nestjs/common';
import { MesssagesService } from './messsages.service';
import { MesssagesController } from './messsages.controller';
import { DatabaseModule } from 'src/database/database.module';
import { LoggerModule } from 'src/my-logger/my-logger.module';
import { SnowflakeModule } from 'src/common/snowflake/snowflake.module';

@Module({
  imports: [DatabaseModule, LoggerModule, SnowflakeModule],
  controllers: [MesssagesController],
  providers: [MesssagesService],
})
export class MesssagesModule {}
