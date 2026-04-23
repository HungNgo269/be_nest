import { Module } from '@nestjs/common';
import { MessagesService } from './messages.service';
import { MessagesController } from './messages.controller';
import { DatabaseModule } from 'src/database/database.module';
import { LoggerModule } from 'src/my-logger/my-logger.module';
import { SnowflakeModule } from 'src/common/snowflake/snowflake.module';
import { BackendCacheModule } from '../cache/cache.module';
import { ConversationsModule } from '../conversations/conversations.module';
import { MessagesCommandService } from './messages.command.service';
import { MessagesQueryService } from './messages.query.service';

@Module({
  imports: [
    DatabaseModule,
    LoggerModule,
    SnowflakeModule,
    BackendCacheModule,
    ConversationsModule,
  ],
  controllers: [MessagesController],
  providers: [MessagesService, MessagesQueryService, MessagesCommandService],
})
export class MessagesModule {}
