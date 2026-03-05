export type FriendshipStatus =
  | 'NONE'
  | 'PENDING_SENT'
  | 'PENDING_RECEIVED'
  | 'ACCEPTED';

export interface FriendRequestUser {
  id: string;
  name: string;
  handle: string | null;
  avatarUrl: string | null;
  direction: 'incoming' | 'outgoing';
  requestId: string;
}

export interface FriendshipStatusResponse {
  status: FriendshipStatus;
}

export interface FriendActionResponse {
  success: boolean;
  message: string;
}
