
export type ProfileTimelineItem = {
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
  targetPostId: string;
  sortAt: Date;
};
