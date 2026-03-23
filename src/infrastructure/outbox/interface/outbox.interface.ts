import type { Prisma } from '@prisma/client';

export type OutboxEventWriter = {
  outboxEvent: Pick<Prisma.TransactionClient['outboxEvent'], 'create'>;
};

export type UserOutboxPayload = Record<string, unknown> & {
  id: string;
  name: string;
  handle: string | null;
  username: string | null;
  bio: string | null;
};

export type PostOutboxPayload = Record<string, unknown> & {
  id: string;
  content: string;
  authorId: string;
  createdAt: string;
};

export interface EmailRegisterPayload {
  email: string;
  token: string;
}

export interface EmailLoginOtpPayload {
  email: string;
  otp: string;
  ipAddress: string | null;
}
