import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { UsersModule } from './users/users.module';
import { PostsModule } from './posts/posts.module';
import { CommentsModule } from './comments/comments.module';
import { LikesModule } from './likes/likes.module';
import { SnowflakeModule } from '../common/snowflake/snowflake.module';
import { SnowflakeService } from '../common/snowflake/snowflake.service';
import { DatabaseModule } from '../database/database.module';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { LoggerModule } from '../my-logger/my-logger.module';
import { AllExceptionsFilter } from '../common/filters/all-exception.filter';
import { AuthModule } from './auth/auth.module';
import { StorageModule } from './storage/storage.module';
import { MessagesModule } from './messages/messages.module';
import { ConversationsModule } from './conversations/conversations.module';
import { SharesModule } from './shares/shares.module';
import { FollowsModule } from './follows/follows.module';
import { FriendsModule } from './friends/friends.module';
import { ReportsModule } from './reports/reports.module';
import { NotificationsModule } from './notifications/notifications.module';
import { InfrastructureElasticsearchModule } from 'src/infrastructure/elasticSearch/elasticsearch.module';
import { SearchModule } from './search/search.module';
import { ScheduleModule } from '@nestjs/schedule';
import { InfrastructureOutboxModule } from 'src/infrastructure/outbox/outbox.module';

@Module({
  imports: [
    SnowflakeModule,
    UsersModule,
    PostsModule,
    CommentsModule,
    LikesModule,
    DatabaseModule,
    ThrottlerModule.forRoot([
      { name: 'short', ttl: 1000, limit: 3 },
      { name: 'long', ttl: 60000, limit: 100 },
    ]),
    ScheduleModule.forRoot(),
    LoggerModule,
    AuthModule,
    StorageModule,
    MessagesModule,
    ConversationsModule,
    SharesModule,
    FollowsModule,
    FriendsModule,
    ReportsModule,
    NotificationsModule,
    InfrastructureElasticsearchModule,
    InfrastructureOutboxModule,
    SearchModule,
  ],
  controllers: [AppController],
  providers: [
    SnowflakeService,
    AppService,
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    {
      provide: APP_FILTER,
      useClass: AllExceptionsFilter,
    },
  ],
})
export class AppModule {}
