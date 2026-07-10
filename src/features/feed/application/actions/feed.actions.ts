"use server";

import { resolveAuthCommunityForContent } from "@/features/communities/application/server/resolve-auth-community";
import { createClient } from "@/shared/lib/supabase/server";
import { fail, ok, type ActionResult } from "@/shared/lib/result";

import type { CreateCommentInput, CreatePostInput, FeedCategory } from "@/features/feed/types";

function mapCategoryToPostType(category: FeedCategory) {
  switch (category) {
    case "Recommendation":
      return "recommendation";
    case "Lost & Found":
      return "lost_found";
    case "Alert":
      return "alert";
    case "Discussion":
    default:
      return "general";
  }
}

export async function createPostAction(input: CreatePostInput): Promise<ActionResult<{ id: string }>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return fail("Not authenticated");

  const communityResult = await resolveAuthCommunityForContent(supabase, user.id);
  if ("error" in communityResult) {
    return fail(communityResult.error);
  }

  const communityId = communityResult.communityId;

  const { data, error } = await supabase
    .from("posts")
    .insert({
      community_id: communityId,
      author_id: user.id,
      post_type: mapCategoryToPostType(input.category),
      title: input.title ?? null,
      body: input.body,
      visibility: "community",
      published_at: new Date().toISOString(),
    })
    .select("id")
    .single();

  if (error || !data) return fail(error?.message ?? "Failed to create post");
  return ok({ id: data.id as string });
}

export async function editPostAction(params: {
  postId: string;
  body: string;
  title?: string | null;
}): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return fail("Not authenticated");

  const { error } = await supabase
    .from("posts")
    .update({
      body: params.body,
      title: params.title ?? null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", params.postId)
    .eq("author_id", user.id);

  if (error) return fail(error.message);
  return ok(undefined);
}

export async function deletePostAction(postId: string): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return fail("Not authenticated");

  // Prefer soft-delete RPC if present; fallback to update deleted_at.
  const { error: rpcErr } = await supabase.rpc("soft_delete_post", {
    p_post_id: postId,
    p_actor_id: user.id,
  });

  if (!rpcErr) return ok(undefined);

  const { error } = await supabase
    .from("posts")
    .update({ deleted_at: new Date().toISOString(), updated_at: new Date().toISOString() })
    .eq("id", postId)
    .eq("author_id", user.id);

  if (error) return fail(error.message);
  return ok(undefined);
}

export async function createCommentAction(input: CreateCommentInput): Promise<ActionResult<{ id: string }>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return fail("Not authenticated");

  const communityResult = await resolveAuthCommunityForContent(supabase, user.id);
  if ("error" in communityResult) {
    return fail(communityResult.error);
  }

  const { data, error } = await supabase
    .from("comments")
    .insert({
      post_id: input.postId,
      author_id: user.id,
      body: input.body,
    })
    .select("id")
    .single();

  if (error || !data) return fail(error?.message ?? "Failed to create comment");
  return ok({ id: data.id as string });
}
