import type { NotificationType } from '@prisma/client';

export type CreateNotificationEventInput = {
  userId: string;
  type: NotificationType;
  actorId?: string | null;
  referenceId?: string | null;
  message: string;
};

export type NotificationSummaryItem = {
  id: string;
  bucketId: string;
  type: NotificationType;
  title: string;
  createdAt: string;
  unreadEvents: number;
  uniqueActors: number;
  referenceId: string | null;
};
