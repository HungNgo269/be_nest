import { Module } from '@nestjs/common';
import { DatabaseModule } from 'src/database/database.module';
import { InfrastructureElasticsearchModule } from 'src/infrastructure/elasticSearch/elasticsearch.module';
import { InfrastructureMailModule } from 'src/infrastructure/mail/mail.module';
import { LoggerModule } from 'src/my-logger/my-logger.module';
import { EmailOutboxHandler } from './handlers/email-outbox.handler';
import {
  OUTBOX_TOPIC_HANDLERS,
} from './handlers/outbox-topic-handler.interface';
import { SearchOutboxHandler } from './handlers/search-outbox.handler';
import { OutboxScheduler } from './outbox.scheduler';
import { OutboxProcessor } from './processor/outbox.processor';
import { OutboxPublisher } from './publisher/outbox.publisher';

@Module({
  imports: [
    DatabaseModule,
    InfrastructureElasticsearchModule,
    InfrastructureMailModule,
    LoggerModule,
  ],
  providers: [
    OutboxPublisher,
    OutboxProcessor,
    OutboxScheduler,
    EmailOutboxHandler,
    SearchOutboxHandler,
    {
      provide: OUTBOX_TOPIC_HANDLERS,
      useFactory: (
        emailHandler: EmailOutboxHandler,
        searchHandler: SearchOutboxHandler,
      ) => [emailHandler, searchHandler],
      inject: [EmailOutboxHandler, SearchOutboxHandler],
    },
  ],
  exports: [OutboxPublisher],
})
export class InfrastructureOutboxModule {}
