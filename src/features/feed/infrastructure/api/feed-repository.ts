import type { SupabaseClient } from "@supabase/supabase-js";

import type { FeedComment, FeedPageCursor, FeedPost } from "@/features/feed/types";

type DbRow = Record<string, unknown>;

function mapFeedPost(row: DbRow, viewerReactedPostIds: Set<string>, viewerBookmarkedPostIds: Set<string>): FeedPost {
  const id = row.id as string;
  return {
    id,
    authorId: row.author_id as string,
    authorName: (row.author_name as string) ?? "Neighbor",
    authorAvatarUrl: (row.author_avatar as string) ?? null,
    authorVerified: Boolean(row.author_verified),
    authorRole: (row.author_role as string) ?? null,
    authorLocation: (row.author_location as string) ?? null,
    publishedAt: row.published_at as string,
    postType: (row.post_type as string) ?? "general",
    title: (row.title as string) ?? null,
    body: (row.body as string) ?? "",
    commentCount: Number(row.comment_count ?? 0),
    reactionCount: Number(row.reaction_count ?? 0),
    viewerHasReacted: viewerReactedPostIds.has(id),
    viewerHasBookmarked: viewerBookmarkedPostIds.has(id),
  };
}

function mapComment(row: DbRow): FeedComment {
  return {
    id: row.id as string,
    postId: row.post_id as string,
    authorId: row.author_id as string,
    authorName: (row.author_name as string) ?? "Neighbor",
    authorAvatarUrl: (row.author_avatar as string) ?? null,
    body: (row.body as string) ?? "",
    createdAt: row.created_at as string,
  };
}

export async function fetchFeedPosts(
  supabase: SupabaseClient,
  params: { communityId: string; cursor: FeedPageCursor; limit: number },
): Promise<{ items: FeedPost[]; nextCursor: FeedPageCursor }> {
  const { cursor, limit, communityId } = params;

  const { data: posts, error: postsError } = await supabase.rpc("get_community_feed", {
    p_community_id: communityId,
    p_cursor: cursor.publishedAt,
    p_limit: limit,
  });

  if (postsError) throw new Error(postsError.message);

  const viewerState = await fetchViewerPostState(supabase, communityId, cursor, limit);

  const reacted = viewerState.reactedPostIds;
  const bookmarked = viewerState.bookmarkedPostIds;

  const items = ((posts ?? []) as DbRow[]).map((row) => mapFeedPost(row, reacted, bookmarked));
  const last = items.at(-1);

  return {
    items,
    nextCursor: { publishedAt: last?.publishedAt ?? null },
  };
}

async function fetchViewerPostState(
  supabase: SupabaseClient,
  communityId: string,
  cursor: FeedPageCursor,
  limit: number,
): Promise<{ reactedPostIds: Set<string>; bookmarkedPostIds: Set<string> }> {
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { reactedPostIds: new Set(), bookmarkedPostIds: new Set() };

  // Pull same post IDs for the current page so we can join viewer-specific state.
  let postIdQuery = supabase
    .from("posts")
    .select("id, published_at")
    .eq("community_id", communityId)
    .is("deleted_at", null)
    .order("is_pinned", { ascending: false })
    .order("published_at", { ascending: false })
    .limit(limit);

  if (cursor.publishedAt) {
    postIdQuery = postIdQuery.lt("published_at", cursor.publishedAt);
  }

  const { data: postRows, error: postErr } = await postIdQuery;
  if (postErr) return { reactedPostIds: new Set(), bookmarkedPostIds: new Set() };

  const postIds = (postRows ?? []).map((p) => p.id as string);
  if (postIds.length === 0) return { reactedPostIds: new Set(), bookmarkedPostIds: new Set() };

  const [reactionsRes, bookmarksRes] = await Promise.all([
    supabase
      .from("reactions")
      .select("post_id")
      .eq("user_id", user.id)
      .eq("reactable_type", "post")
      .in("post_id", postIds),
    supabase
      .from("bookmarks")
      .select("post_id")
      .eq("user_id", user.id)
      .eq("bookmarkable_type", "post")
      .in("post_id", postIds),
  ]);

  const reactedPostIds = new Set(
    (reactionsRes.data ?? [])
      .map((r) => (r as DbRow).post_id as string)
      .filter(Boolean),
  );
  const bookmarkedPostIds = new Set(
    (bookmarksRes.data ?? [])
      .map((b) => (b as DbRow).post_id as string)
      .filter(Boolean),
  );

  return { reactedPostIds, bookmarkedPostIds };
}

export async function fetchPostComments(
  supabase: SupabaseClient,
  postId: string,
): Promise<FeedComment[]> {
  const { data, error } = await supabase
    .from("comments")
    .select("id, post_id, author_id, body, created_at, profiles:author_id(display_name, avatar_url)")
    .eq("post_id", postId)
    .is("deleted_at", null)
    .order("created_at", { ascending: true });

  if (error) throw new Error(error.message);

  return (data ?? []).map((row) => {
    const r = row as DbRow;
    const profile = (r.profiles as DbRow | null) ?? null;
    return mapComment({
      id: r.id,
      post_id: r.post_id,
      author_id: r.author_id,
      body: r.body,
      created_at: r.created_at,
      author_name: profile?.display_name,
      author_avatar: profile?.avatar_url,
    });
  });
}

export async function togglePostReaction(
  supabase: SupabaseClient,
  postId: string,
): Promise<{ reacted: boolean }> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { data: existing, error: selErr } = await supabase
    .from("reactions")
    .select("id")
    .eq("user_id", user.id)
    .eq("reactable_type", "post")
    .eq("post_id", postId)
    .maybeSingle();

  if (selErr) throw new Error(selErr.message);

  if (existing?.id) {
    const { error: delErr } = await supabase.from("reactions").delete().eq("id", existing.id);
    if (delErr) throw new Error(delErr.message);
    return { reacted: false };
  }

  const { error: insErr } = await supabase.from("reactions").insert({
    user_id: user.id,
    reactable_type: "post",
    post_id: postId,
    reaction_type: "like",
  });

  if (insErr) throw new Error(insErr.message);
  return { reacted: true };
}

export async function togglePostBookmark(
  supabase: SupabaseClient,
  postId: string,
): Promise<{ bookmarked: boolean }> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { data: existing, error: selErr } = await supabase
    .from("bookmarks")
    .select("id")
    .eq("user_id", user.id)
    .eq("bookmarkable_type", "post")
    .eq("post_id", postId)
    .maybeSingle();

  if (selErr) throw new Error(selErr.message);

  if (existing?.id) {
    const { error: delErr } = await supabase.from("bookmarks").delete().eq("id", existing.id);
    if (delErr) throw new Error(delErr.message);
    return { bookmarked: false };
  }

  const { error: insErr } = await supabase.from("bookmarks").insert({
    user_id: user.id,
    bookmarkable_type: "post",
    post_id: postId,
  });

  if (insErr) throw new Error(insErr.message);
  return { bookmarked: true };
}

export async function attachPostMedia(
  supabase: SupabaseClient,
  params: { postId: string; mediaId: string; sortOrder?: number },
) {
  const { error } = await supabase.from("post_media").insert({
    post_id: params.postId,
    media_id: params.mediaId,
    sort_order: params.sortOrder ?? 0,
  });

  if (error) throw new Error(error.message);
}
