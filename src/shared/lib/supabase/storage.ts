import type { SupabaseClient } from "@supabase/supabase-js";

import type { STORAGE_BUCKETS } from "@/shared/constants";
import { fail, ok, type ActionResult } from "@/shared/lib/result";

export type ContentMediaBucket =
  | typeof STORAGE_BUCKETS.POST
  | typeof STORAGE_BUCKETS.MARKETPLACE
  | typeof STORAGE_BUCKETS.PROFILE;

function extensionFromMime(mime: string) {
  if (mime === "image/png") return "png";
  if (mime === "image/webp") return "webp";
  if (mime === "image/gif") return "gif";
  return "jpg";
}

export async function uploadCommunityImage(
  supabase: SupabaseClient,
  params: {
    bucket: ContentMediaBucket;
    userId: string;
    communityId: string;
    blob: Blob;
    prefix?: string;
  },
): Promise<ActionResult<{ publicUrl: string; storagePath: string }>> {
  const extension = extensionFromMime(params.blob.type || "image/jpeg");
  const prefix = params.prefix ?? "image";
  const storagePath = `${params.userId}/${params.communityId}/${prefix}-${Date.now()}.${extension}`;

  const { error: uploadError } = await supabase.storage.from(params.bucket).upload(storagePath, params.blob, {
    cacheControl: "3600",
    upsert: false,
    contentType: params.blob.type || "image/jpeg",
  });

  if (uploadError) return fail(uploadError.message);

  const { data } = supabase.storage.from(params.bucket).getPublicUrl(storagePath);

  return ok({ publicUrl: data.publicUrl, storagePath });
}

export async function createMediaRecord(
  supabase: SupabaseClient,
  params: {
    communityId: string;
    storagePath: string;
    publicUrl: string;
    mimeType: string;
    fileSizeBytes: number;
    mediaType?: "image" | "video" | "audio" | "document";
  },
): Promise<ActionResult<{ id: string }>> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return fail("Not authenticated");

  const { data, error } = await supabase
    .from("media")
    .insert({
      uploader_id: user.id,
      community_id: params.communityId,
      media_type: params.mediaType ?? "image",
      storage_path: params.storagePath,
      public_url: params.publicUrl,
      mime_type: params.mimeType,
      file_size_bytes: params.fileSizeBytes,
    })
    .select("id")
    .single();

  if (error || !data) return fail(error?.message ?? "Failed to create media record");
  return ok({ id: data.id as string });
}

export async function deleteStorageObject(
  supabase: SupabaseClient,
  bucket: ContentMediaBucket,
  storagePath: string,
): Promise<ActionResult> {
  const { error } = await supabase.storage.from(bucket).remove([storagePath]);
  if (error) return fail(error.message);
  return ok(undefined);
}
