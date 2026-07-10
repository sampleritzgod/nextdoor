"use client";

import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

import {
  createCommentAction,
  createPostAction,
  deletePostAction,
  editPostAction,
} from "@/features/feed/application/actions/feed.actions";
import {
  fetchFeedPosts,
  fetchPostComments,
  togglePostBookmark,
  togglePostReaction,
} from "@/features/feed/infrastructure/api/feed-repository";
import type { CreatePostInput, FeedCategory, FeedPost } from "@/features/feed/types";
import { useProfile } from "@/features/auth/presentation/providers/auth-provider";
import { useCurrentCommunity } from "@/features/communities/application/hooks/use-community";
import { QUERY_KEYS } from "@/shared/constants";
import { QUERY_CACHE } from "@/shared/lib/query/cache-config";
import { createClient } from "@/shared/lib/supabase/client";
import { ensureCommunityContextForWrite } from "@/shared/lib/supabase/ensure-community-context";
import { subscribeTableInvalidation } from "@/shared/lib/supabase/realtime";

const PAGE_SIZE = 20;

export function useFeed() {
  const profile = useProfile();
  const { community } = useCurrentCommunity();
  const communityId = profile?.communityId ?? community?.id;
  const queryClient = useQueryClient();

  const query = useInfiniteQuery({
    queryKey: [QUERY_KEYS.FEED, communityId],
    initialPageParam: { publishedAt: null as string | null },
    queryFn: async ({ pageParam }) => {
      if (!communityId) return { items: [] as FeedPost[], nextCursor: { publishedAt: null } };
      const supabase = createClient();
      return fetchFeedPosts(supabase, {
        communityId,
        cursor: pageParam,
        limit: PAGE_SIZE,
      });
    },
    getNextPageParam: (lastPage) =>
      lastPage.items.length < PAGE_SIZE ? undefined : lastPage.nextCursor,
    enabled: Boolean(communityId),
    staleTime: QUERY_CACHE.FEED,
  });

  useEffect(() => {
    if (!communityId) return;
    const supabase = createClient();
    return subscribeTableInvalidation({
      supabase,
      channelName: `feed-posts-${communityId}`,
      table: "posts",
      filter: `community_id=eq.${communityId}`,
      queryClient,
      queryKey: [QUERY_KEYS.FEED, communityId],
    });
  }, [communityId, queryClient]);

  const createPost = useMutation({
    mutationFn: async (input: CreatePostInput) => {
      const result = await createPostAction(input);
      if (!result.success) throw new Error(result.error);
      return result.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.FEED, communityId] });
    },
  });

  const deletePost = useMutation({
    mutationFn: async (postId: string) => {
      const result = await deletePostAction(postId);
      if (!result.success) throw new Error(result.error);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.FEED, communityId] });
    },
  });

  const editPost = useMutation({
    mutationFn: async (params: { postId: string; body: string }) => {
      const result = await editPostAction(params);
      if (!result.success) throw new Error(result.error);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.FEED, communityId] });
    },
  });

  const toggleReaction = useMutation({
    mutationFn: async (postId: string) => {
      const supabase = createClient();
      return togglePostReaction(supabase, postId);
    },
    onMutate: async (postId) => {
      await queryClient.cancelQueries({ queryKey: [QUERY_KEYS.FEED, communityId] });
      const previous = queryClient.getQueryData([QUERY_KEYS.FEED, communityId]);
      queryClient.setQueryData([QUERY_KEYS.FEED, communityId], (old: unknown) => {
        if (!old || typeof old !== "object" || !("pages" in old)) return old;
        const data = old as {
          pages: Array<{ items: FeedPost[]; nextCursor: { publishedAt: string | null } }>;
        };
        return {
          ...data,
          pages: data.pages.map((page) => ({
            ...page,
            items: page.items.map((post) =>
              post.id === postId
                ? {
                    ...post,
                    viewerHasReacted: !post.viewerHasReacted,
                    reactionCount: post.viewerHasReacted
                      ? Math.max(post.reactionCount - 1, 0)
                      : post.reactionCount + 1,
                  }
                : post,
            ),
          })),
        };
      });
      return { previous };
    },
    onError: (_err, _id, ctx) => {
      if (ctx?.previous) queryClient.setQueryData([QUERY_KEYS.FEED, communityId], ctx.previous);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.FEED, communityId] });
    },
  });

  const toggleBookmark = useMutation({
    mutationFn: async (postId: string) => {
      const supabase = createClient();
      return togglePostBookmark(supabase, postId);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.FEED, communityId] });
    },
  });

  const posts = query.data?.pages.flatMap((p) => p.items) ?? [];

  return {
    posts,
    communityName: community?.name ?? "Your Community",
    isLoading: query.isLoading,
    isFetchingNextPage: query.isFetchingNextPage,
    hasNextPage: query.hasNextPage,
    fetchNextPage: query.fetchNextPage,
    createPost,
    deletePost,
    editPost,
    toggleReaction,
    toggleBookmark,
    refetch: query.refetch,
  };
}

export function usePostComments(postId: string) {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: [QUERY_KEYS.FEED_COMMENTS, postId],
    queryFn: async () => {
      const supabase = createClient();
      return fetchPostComments(supabase, postId);
    },
    enabled: Boolean(postId),
  });

  useEffect(() => {
    if (!postId) return;
    const supabase = createClient();
    return subscribeTableInvalidation({
      supabase,
      channelName: `feed-comments-${postId}`,
      table: "comments",
      filter: `post_id=eq.${postId}`,
      queryClient,
      queryKey: [QUERY_KEYS.FEED_COMMENTS, postId],
    });
  }, [postId, queryClient]);

  const addComment = useMutation({
    mutationFn: async (body: string) => {
      const supabase = createClient();
      await ensureCommunityContextForWrite(supabase);
      const result = await createCommentAction({ postId, body });
      if (!result.success) throw new Error(result.error);
      return result.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.FEED_COMMENTS, postId] });
      void queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.FEED] });
    },
  });

  return {
    comments: query.data ?? [],
    isLoading: query.isLoading,
    addComment,
  };
}

export function categoryLabelFromPostType(postType: string): FeedCategory {
  switch (postType) {
    case "recommendation":
      return "Recommendation";
    case "lost_found":
      return "Lost & Found";
    case "alert":
      return "Alert";
    default:
      return "Discussion";
  }
}

export function formatRelativeTime(iso: string) {
  const date = new Date(iso);
  const diffMs = Date.now() - date.getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}
