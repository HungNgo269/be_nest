import { OutboxEvent, OutboxTopic } from '@prisma/client';

export const OUTBOX_TOPIC_HANDLERS = 'OUTBOX_TOPIC_HANDLERS';

export interface OutboxTopicHandler {
  supports(topic: OutboxTopic): boolean;
  handle(entry: OutboxEvent): Promise<void>;
}
