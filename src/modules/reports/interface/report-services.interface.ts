export interface ReportRecord {
  id: string;
  reporterId: string;
  postId: string | null;
  commentId: string | null;
  text: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface PostReportUpsertArgs {
  where: {
    reporterId_postId: {
      reporterId: string;
      postId: string;
    };
  };
  create: {
    id: string;
    reporterId: string;
    postId: string;
    text: string | null;
  };
  update: {
    text: string | null;
  };
}

export interface CommentReportUpsertArgs {
  where: {
    reporterId_commentId: {
      reporterId: string;
      commentId: string;
    };
  };
  create: {
    id: string;
    reporterId: string;
    commentId: string;
    text: string | null;
  };
  update: {
    text: string | null;
  };
}

export interface PostReportDelegate {
  upsert(args: PostReportUpsertArgs): Promise<ReportRecord>;
}

export interface CommentReportDelegate {
  upsert(args: CommentReportUpsertArgs): Promise<ReportRecord>;
}

export interface CreatePostReportInput {
  reporterId: string;
  postId: string;
  text?: string;
}

export interface CreateCommentReportInput {
  reporterId: string;
  commentId: string;
  text?: string;
}
