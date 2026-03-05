import { Module } from '@nestjs/common';
import { ConversationsService } from './conversations.service';
import { ConversationsController } from './conversations.controller';
import { DatabaseModule } from 'src/database/database.module';
import { LoggerModule } from 'src/my-logger/my-logger.module';
import { SnowflakeModule } from 'src/common/snowflake/snowflake.module';
import { NonEmptyParamPipe } from './pipes/non-empty-param.pipe';

@Module({
  imports: [DatabaseModule, LoggerModule, SnowflakeModule],
  controllers: [ConversationsController],
  providers: [ConversationsService, NonEmptyParamPipe],
})
export class ConversationsModule {}
