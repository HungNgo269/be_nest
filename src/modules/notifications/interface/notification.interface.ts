import { NotificationType } from '@prisma/client';

export type BucketSnapshot = {
  bucketId: string;
  type: NotificationType;
  referenceId: string | null;
  latestActorId: string | null;
  latestAt: string;
  unreadEvents: number;
  actorIds: string[];
};

export type BucketUpdateInput = {
  userId: string;
  bucketId: string;
  type: NotificationType;
  referenceId: string | null;
  actorId: string | null;
  createdAtIso: string;
};

export type BucketHash = Partial<{
  type: string;
  referenceId: string;
  latestActorId: string;
  latestAt: string;
  count: string;
}>;
