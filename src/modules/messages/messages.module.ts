import { Module } from '@nestjs/common';
import { MessagesService } from './messages.service';
import { MessagesController } from './messages.controller';
import { DatabaseModule } from 'src/database/database.module';
import { LoggerModule } from 'src/my-logger/my-logger.module';
import { SnowflakeModule } from 'src/common/snowflake/snowflake.module';

@Module({
  imports: [DatabaseModule, LoggerModule, SnowflakeModule],
  controllers: [MessagesController],
  providers: [MessagesService],
})
export class MessagesModule {}
