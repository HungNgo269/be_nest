import type { Prisma } from '@prisma/client';

export type SearchOutboxEventWriter = {
  outboxEvent: Pick<Prisma.TransactionClient['outboxEvent'], 'create'>;
};
