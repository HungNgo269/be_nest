export interface FeedPostsParams {
  page?: number;
  limit?: number;
}

export interface UploadImageInput {
  buffer: Buffer;
  mimetype: string;
}

export interface CreatePostInput {
  authorId: string;
  content: string;
  mediaUrls?: string[];
}

export interface FeedPostsResponse {
  posts: Array<{
    id: string;
    content: string;
    mediaUrls: string[];
    createdAt: Date;
    author: {
      id: string;
      handle: string | null;
      name: string;
      email: string;
      avatarUrl: string | null;
      gender: string | null;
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
