export interface CreateCommentInput {
  content: string;
  postId: string;
  authorId: string;
  parentId?: string;
}
