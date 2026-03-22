import type { NotificationType } from '@prisma/client';

export type BucketAggregate = {
  type: NotificationType;
  referenceId: string | null;
  latestAt: string;
  latestActorId: string | null;
  unreadEvents: number;
  actorIds: Set<string>;
};
