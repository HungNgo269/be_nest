import {
  OutboxAggregateType,
  OutboxEventType,
  OutboxStatus,
  OutboxTopic,
} from '@prisma/client';

export { OutboxAggregateType, OutboxEventType, OutboxStatus, OutboxTopic };

export type UserSearchDocument = {
  id: string;
  name: string;
  handle: string | null;
  bio?: string | null;
};

export type PostSearchDocument = {
  id: string;
  content: string;
  authorId: string;
  createdAt: Date;
};

export type UserOutboxPayload = {
  id: string;
  name: string;
  handle: string | null;
  username: string | null;
  bio: string | null;
};

export type PostOutboxPayload = {
  id: string;
  content: string;
  authorId: string;
  createdAt: string;
};
