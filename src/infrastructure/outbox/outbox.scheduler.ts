import { Injectable } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { MyLoggerService } from 'src/my-logger/my-logger.service';
import { OutboxProcessor } from './processor/outbox.processor';

@Injectable()
export class OutboxScheduler {
  private processing = false;

  constructor(
    private readonly outboxProcessor: OutboxProcessor,
    private readonly logger: MyLoggerService,
  ) {
    this.logger.setContext(OutboxScheduler.name);
  }

  @Interval(3000)
  async handleInterval() {
    if (this.processing) {
      return;
    }

    this.processing = true;
    try {
      await this.outboxProcessor.processBatch();
    } catch (error) {
      this.logger.error(
        'Unexpected outbox scheduler error',
        error instanceof Error ? error.stack : undefined,
      );
    } finally {
      this.processing = false;
    }
  }
}
