// Feature-specific TypeScript types

export type FeedCategory =
  | "Discussion"
  | "Recommendation"
  | "Lost & Found"
  | "Alert";

export type FeedPost = {
  id: string;
  authorId: string;
  authorName: string;
  authorAvatarUrl: string | null;
  authorVerified: boolean;
  authorRole: string | null;
  authorLocation: string | null;
  publishedAt: string;
  postType: string;
  title: string | null;
  body: string;
  commentCount: number;
  reactionCount: number;
  viewerHasReacted: boolean;
  viewerHasBookmarked: boolean;
};

export type FeedComment = {
  id: string;
  postId: string;
  authorId: string;
  authorName: string;
  authorAvatarUrl: string | null;
  body: string;
  createdAt: string;
};

export type FeedPageCursor = {
  publishedAt: string | null;
};

export type CreatePostInput = {
  category: FeedCategory;
  body: string;
  title?: string | null;
};

export type CreateCommentInput = {
  postId: string;
  body: string;
};
