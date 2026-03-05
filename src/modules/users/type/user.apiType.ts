
export type UserProfileFeedParams = {
  page?: number;
  limit?: number;
  viewerId?: string;
};

export type UserProfileFeedResponse = {
  user: {
    id: string;
    handle: string | null;
    name: string;
    email: string;
    gender: string;
    avatarUrl: string | null;
    friendsCount: number;
    followersCount: number;
    followingCount: number;
    isFollowing: boolean;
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
};