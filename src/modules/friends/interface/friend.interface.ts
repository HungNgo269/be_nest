export type FriendshipStatus =
  | 'NONE'
  | 'PENDING_SENT'
  | 'PENDING_RECEIVED'
  | 'ACCEPTED';

export type FriendRequestUser = {
  id: string;
  name: string;
  handle: string | null;
  avatarUrl: string | null;
  /** "incoming" = they sent to me, "outgoing" = I sent to them */
  direction: 'incoming' | 'outgoing';
  requestId: string;
};

export type FriendshipStatusResponse = {
  status: FriendshipStatus;
};

export type FriendActionResponse = {
  success: boolean;
  message: string;
};
