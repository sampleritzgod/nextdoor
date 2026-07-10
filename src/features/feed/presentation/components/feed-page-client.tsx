"use client";

import { useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  Image as ImageIcon,
  MessageCircle,
  MoreHorizontal,
  Pencil,
  Send,
  Share2,
  Smile,
  ThumbsUp,
} from "lucide-react";

import {
  categoryLabelFromPostType,
  formatRelativeTime,
  useFeed,
  usePostComments,
} from "@/features/feed/application/hooks/use-feed";
import { attachPostMedia } from "@/features/feed/infrastructure/api/feed-repository";
import type { FeedCategory, FeedPost } from "@/features/feed/types";
import { useProfile } from "@/features/auth/presentation/providers/auth-provider";
import { useHasCommunity } from "@/features/communities/application/hooks/use-has-community";
import { CommunityEmptyState } from "@/features/communities/presentation/components/community-empty-state";
import { ConfirmDialog, FormSheet } from "@/shared/components/molecules";
import { AppPageHeader } from "@/shared/components/layout/app-page-header";
import { AppPageLayout } from "@/shared/components/layout/app-page-layout";
import { useCommunityImageUpload } from "@/shared/hooks/use-community-image-upload";
import { Avatar, AvatarFallback } from "@/shared/components/ui/avatar";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";
import { Textarea } from "@/shared/components/ui/textarea";
import { STORAGE_BUCKETS } from "@/shared/constants";
import { createClient } from "@/shared/lib/supabase/client";
import { ensureCommunityContextForWrite, getMutationErrorMessage } from "@/shared/lib/supabase/ensure-community-context";
import { ContentLoading, toast } from "@/shared/components/organisms";

const FeedRightPanel = dynamic(
  () => import("@/shared/components/layout/feed-right-panel").then((mod) => mod.FeedRightPanel),
  {
    loading: () => (
      <div className="hidden space-y-5 xl:block">
        <div className="h-48 animate-pulse rounded-xl bg-muted" />
        <div className="h-48 animate-pulse rounded-xl bg-muted" />
      </div>
    ),
  },
);

const feedRightPanel = <FeedRightPanel />;

function initialsFromName(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function PostComments({ postId }: { postId: string }) {
  const { comments, addComment } = usePostComments(postId);
  const [commentText, setCommentText] = useState("");

  return (
    <>
      {comments.length > 0 && (
        <div className="space-y-4 rounded-xl border border-border bg-muted p-4">
          {comments.map((comment) => (
            <div key={comment.id} className="flex items-start gap-3 text-sm">
              <Avatar className="size-9 border border-border bg-card">
                <AvatarFallback className="text-[10px] font-bold text-primary">
                  {initialsFromName(comment.authorName)}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 rounded-xl border border-border bg-card p-3">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-xs font-bold text-foreground">{comment.authorName}</h4>
                  <span className="text-[10px] font-medium text-muted-foreground">
                    {formatRelativeTime(comment.createdAt)}
                  </span>
                </div>
                <p className="mt-1 break-words text-sm font-medium leading-relaxed text-foreground">{comment.body}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="flex items-center gap-2">
        <Avatar className="size-9 border border-border bg-muted">
          <AvatarFallback className="text-[10px] font-bold text-primary">ME</AvatarFallback>
        </Avatar>
        <div className="relative flex-1">
          <input
            type="text"
            aria-label="Write a comment"
            placeholder="Write a comment..."
            value={commentText}
            onChange={(e) => setCommentText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && commentText.trim()) {
                addComment.mutate(commentText.trim(), {
                  onSuccess: () => setCommentText(""),
                });
              }
            }}
            className="h-10 w-full rounded-full border border-border bg-muted px-4 pr-10 text-sm text-foreground outline-none transition-all placeholder:text-muted-foreground focus:border-primary focus:bg-card"
          />
          <Smile className="absolute right-3.5 top-2.5 size-4 text-muted-foreground opacity-50" aria-hidden />
        </div>
      </div>
    </>
  );
}

function FeedPostCard({
  post,
  currentUserId,
  onToggleReaction,
  onDelete,
  onEdit,
  onShare,
  isDeleting,
}: {
  post: FeedPost;
  currentUserId?: string;
  onToggleReaction: (postId: string) => void;
  onDelete: (postId: string) => void;
  onEdit: (post: FeedPost) => void;
  onShare: (postId: string) => void;
  isDeleting?: boolean;
}) {
  const [showComments, setShowComments] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const isOwnPost = currentUserId === post.authorId;

  return (
    <Card className="rounded-xl border border-border bg-card">
      <CardContent className="space-y-4 p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex gap-3">
            <Avatar className="size-11 border border-border bg-muted">
              <AvatarFallback className="text-xs font-bold text-primary">
                {initialsFromName(post.authorName)}
              </AvatarFallback>
            </Avatar>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-foreground">{post.authorName}</h3>
                {post.authorRole ? (
                  <Badge className="rounded-full border border-primary/30 bg-muted px-2 py-0.5 text-[10px] font-semibold text-primary hover:bg-muted">
                    {post.authorRole}
                  </Badge>
                ) : null}
              </div>
              <p className="mt-0.5 text-xs font-medium text-muted-foreground">
                {post.authorLocation ?? "Community member"} · {formatRelativeTime(post.publishedAt)}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            {isOwnPost ? (
              <Button
                variant="ghost"
                size="icon"
                aria-label="Edit post"
                className="size-9 rounded-lg text-muted-foreground hover:text-foreground"
                onClick={() => onEdit(post)}
              >
                <Pencil className="size-4" />
              </Button>
            ) : null}
            {isOwnPost ? (
              <Button
                variant="ghost"
                size="icon"
                aria-label="Delete post"
                className="size-9 rounded-lg text-muted-foreground hover:text-foreground"
                onClick={() => setConfirmOpen(true)}
              >
                <MoreHorizontal className="size-4" />
              </Button>
            ) : null}
          </div>
        </div>

        <ConfirmDialog
          open={confirmOpen}
          onOpenChange={setConfirmOpen}
          title="Delete post?"
          description="This post will be permanently removed from the feed."
          confirmLabel="Delete"
          variant="destructive"
          isLoading={isDeleting}
          onConfirm={() => {
            onDelete(post.id);
            setConfirmOpen(false);
          }}
        />

        <Badge variant="outline" className="rounded-md border-border px-2 py-0.5 text-[10px] font-bold uppercase text-muted-foreground">
          {categoryLabelFromPostType(post.postType)}
        </Badge>

        <p className="break-words text-[15px] font-medium leading-relaxed text-foreground">{post.body}</p>

        <div className="flex items-center gap-6 border-y border-border py-3 text-xs font-semibold text-muted-foreground">
          <button
            type="button"
            className={`flex items-center gap-1.5 transition-colors ${post.viewerHasReacted ? "text-primary" : "hover:text-primary"}`}
            onClick={() => onToggleReaction(post.id)}
          >
            <ThumbsUp className="size-4" />
            <span>{post.reactionCount} Upvotes</span>
          </button>
          <button
            type="button"
            className="flex items-center gap-1.5 transition-colors hover:text-primary"
            onClick={() => setShowComments((v) => !v)}
          >
            <MessageCircle className="size-4" />
            <span>{post.commentCount} Comments</span>
          </button>
          <button
            type="button"
            className="ml-auto flex items-center gap-1.5 transition-colors hover:text-primary"
            onClick={() => onShare(post.id)}
          >
            <Share2 className="size-4" />
            <span>Share</span>
          </button>
        </div>

        {showComments ? <PostComments postId={post.id} /> : null}
      </CardContent>
    </Card>
  );
}

export function FeedPageClient() {
  const [newPostText, setNewPostText] = useState("");
  const [activeCategory, setActiveCategory] = useState<FeedCategory>("Discussion");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [editingPost, setEditingPost] = useState<FeedPost | null>(null);
  const [editBody, setEditBody] = useState("");
  const imageInputRef = useRef<HTMLInputElement>(null);
  const profile = useProfile();
  const { uploadImage, progress: uploadProgress } = useCommunityImageUpload();
  const { hasCommunity, isLoading: communityLoading } = useHasCommunity();
  const {
    posts,
    isLoading,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
    createPost,
    deletePost,
    editPost,
    toggleReaction,
  } = useFeed();

  const handleSharePost = async (postId: string) => {
    const url = `${window.location.origin}/feed?highlight=${postId}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Link copied to clipboard");
    } catch {
      toast.error("Could not copy link");
    }
  };

  const handleCreatePost = () => {
    if (!newPostText.trim()) return;
    createPost.mutate(
      { category: activeCategory, body: newPostText.trim() },
      {
        onSuccess: async (data) => {
          const fileToUpload = imageFile;
          setNewPostText("");
          setImageFile(null);
          if (fileToUpload && data?.id && profile?.id) {
            try {
              const supabase = createClient();
              const communityId = await ensureCommunityContextForWrite(supabase);
              const { mediaId } = await uploadImage({
                file: fileToUpload,
                bucket: STORAGE_BUCKETS.POST,
                userId: profile.id,
                communityId,
                prefix: "post",
              });
              await attachPostMedia(supabase, { postId: data.id, mediaId });
            } catch (error) {
              toast.error("Post published, but image upload failed", {
                description: error instanceof Error ? error.message : "Try again from your post.",
              });
              return;
            }
          }
          toast.success("Post published");
        },
        onError: (error) => {
          toast.error("Could not publish post", {
            description: getMutationErrorMessage(error),
          });
        },
      },
    );
  };

  const handleSaveEdit = () => {
    if (!editingPost || !editBody.trim()) return;
    editPost.mutate(
      { postId: editingPost.id, body: editBody.trim() },
      {
        onSuccess: () => {
          setEditingPost(null);
          setEditBody("");
          toast.success("Post updated");
        },
        onError: () => toast.error("Could not update post"),
      },
    );
  };

  if (communityLoading) {
    return (
      <AppPageLayout mainWidth="feed" rightPanel={feedRightPanel}>
        <ContentLoading variant="feed" count={3} />
      </AppPageLayout>
    );
  }

  if (!hasCommunity) {
    return (
      <AppPageLayout mainWidth="feed" rightPanel={feedRightPanel}>
        <CommunityEmptyState description="Join or create one to see local posts." />
      </AppPageLayout>
    );
  }

  return (
    <AppPageLayout mainWidth="feed" rightPanel={feedRightPanel}>
      <div className="space-y-6">
        <AppPageHeader
          title="Neighborhood Feed"
          description="What is happening in your community today"
        />

        <Card className="rounded-xl border border-border bg-card">
          <CardContent className="space-y-4 p-6">
            <div className="flex gap-4">
              <Avatar className="size-11 border border-border bg-muted">
                <AvatarFallback className="text-xs font-bold text-primary">
                  {initialsFromName(profile?.displayName ?? "Me")}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1">
                <Textarea
                  placeholder="Share an update, request a recommendation, or ask a question..."
                  value={newPostText}
                  onChange={(e) => setNewPostText(e.target.value)}
                  className="min-h-[96px] border-none px-0 py-1 text-[15px] text-foreground shadow-none focus-visible:ring-0 placeholder:text-muted-foreground"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
              <div className="flex flex-wrap items-center gap-2">
                {(["Discussion", "Recommendation", "Lost & Found", "Alert"] as const).map((cat) => (
                  <Button
                    key={cat}
                    size="sm"
                    variant={activeCategory === cat ? "default" : "outline"}
                    onClick={() => setActiveCategory(cat)}
                    className="h-8 rounded-full px-3 text-xs font-semibold"
                  >
                    {cat}
                  </Button>
                ))}
              </div>
              <div className="flex items-center gap-1">
                <input
                  ref={imageInputRef}
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(e) => setImageFile(e.target.files?.[0] ?? null)}
                />
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-9 rounded-lg text-muted-foreground"
                  aria-label="Attach image"
                  onClick={() => imageInputRef.current?.click()}
                >
                  <ImageIcon className="size-4" />
                </Button>
                {imageFile ? (
                  <span className="max-w-[120px] truncate text-xs text-muted-foreground">{imageFile.name}</span>
                ) : null}
                {uploadProgress !== null ? (
                  <span className="text-xs text-muted-foreground">Uploading {uploadProgress}%</span>
                ) : null}
                <Button
                  size="sm"
                  className="ml-auto h-9 gap-1 rounded-lg px-4 font-semibold"
                  disabled={!newPostText.trim() || createPost.isPending}
                  onClick={handleCreatePost}
                >
                  Post
                  <Send className="size-3" />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-5">
          {isLoading ? <ContentLoading variant="feed" count={3} /> : null}
          {!isLoading && posts.length === 0 ? (
            <Card className="rounded-xl border border-border bg-card">
              <CardContent className="p-6 text-sm text-muted-foreground">
                No posts yet. Be the first to share an update with your community.
              </CardContent>
            </Card>
          ) : null}
          {posts.map((post) => (
            <FeedPostCard
              key={post.id}
              post={post}
              currentUserId={profile?.id}
              onToggleReaction={(id) => toggleReaction.mutate(id)}
              onEdit={(selected) => {
                setEditingPost(selected);
                setEditBody(selected.body);
              }}
              onShare={(id) => void handleSharePost(id)}
              onDelete={(id) =>
                deletePost.mutate(id, {
                  onSuccess: () => toast.success("Post deleted"),
                  onError: () => toast.error("Could not delete post"),
                })
              }
              isDeleting={deletePost.isPending}
            />
          ))}
          {hasNextPage ? (
            <Button
              variant="outline"
              className="h-11 w-full rounded-xl border-border bg-card font-semibold"
              disabled={isFetchingNextPage}
              onClick={() => fetchNextPage()}
            >
              {isFetchingNextPage ? "Loading..." : "Load more"}
            </Button>
          ) : null}
        </div>

        <FormSheet
          open={Boolean(editingPost)}
          onOpenChange={(open) => {
            if (!open) {
              setEditingPost(null);
              setEditBody("");
            }
          }}
          title="Edit post"
          description="Update what you shared with your community."
          submitLabel="Save changes"
          isSubmitting={editPost.isPending}
          onSubmit={(event) => {
            event.preventDefault();
            handleSaveEdit();
          }}
        >
          <Textarea
            value={editBody}
            onChange={(e) => setEditBody(e.target.value)}
            className="min-h-[120px]"
          />
        </FormSheet>
      </div>
    </AppPageLayout>
  );
}
