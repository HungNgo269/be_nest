import type { Request } from 'express';

export type ConversationsAuthenticatedRequest = Request & {
  user: {
    id: string;
    email: string;
  };
};
