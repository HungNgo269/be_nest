export interface UserProfileFeedParams {
  page?: number;
  limit?: number;
  viewerId?: string;
}

export interface UserProfileFeedResponse {
  user: {
    id: string;
    handle: string | null;
    name: string;
    email: string;
    gender: string;
    avatarUrl: string | null;
    bio: string | null;
    friendsCount: number;
    followersCount: number;
    followingCount: number;
    isFollowing: boolean;
    friendshipStatus: 'NONE' | 'PENDING_SENT' | 'PENDING_RECEIVED' | 'ACCEPTED';
  };
  posts: Array<{
    id: string;
    sourcePostId?: string;
    content: string;
    mediaUrls: string[];
    createdAt: Date;
    sharedAt?: Date;
    sharedBy?: {
      id: string;
      handle: string | null;
      name: string;
      email: string;
      avatarUrl: string | null;
    };
    author: {
      id: string;
      handle: string | null;
      name: string;
      email: string;
      avatarUrl: string | null;
    };
    commentsCount: number;
    likesCount: number;
    sharesCount: number;
    likedByMe: boolean;
  }>;
  pagination: {
    page: number;
    limit: number;
    hasMore: boolean;
    totalPosts: number;
  };
}
