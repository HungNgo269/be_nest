import { Module } from '@nestjs/common';
import { ConversationsService } from './conversations.service';
import { ConversationsController } from './conversations.controller';
import { DatabaseModule } from 'src/database/database.module';
import { LoggerModule } from 'src/my-logger/my-logger.module';
import { SnowflakeModule } from 'src/common/snowflake/snowflake.module';
import { NonEmptyParamPipe } from './pipes/non-empty-param.pipe';
import { BackendCacheModule } from '../cache/cache.module';
import { ConversationAccessService } from './conversation-access.service';
import { ConversationCacheService } from './conversation-cache.service';
import { ConversationsCommandService } from './conversations.command.service';
import { ConversationsQueryService } from './conversations.query.service';

@Module({
  imports: [DatabaseModule, LoggerModule, SnowflakeModule, BackendCacheModule],
  controllers: [ConversationsController],
  providers: [
    ConversationsService,
    ConversationsQueryService,
    ConversationsCommandService,
    ConversationAccessService,
    ConversationCacheService,
    NonEmptyParamPipe,
  ],
  exports: [ConversationAccessService, ConversationCacheService],
})
export class ConversationsModule {}
