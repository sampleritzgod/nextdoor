import type { SupabaseClient } from "@supabase/supabase-js";

import { PROFILE_STORAGE_BUCKET } from "@/features/profile/domain/constants";

export async function uploadProfileImage(
  supabase: SupabaseClient,
  userId: string,
  type: "avatar" | "cover",
  blob: Blob,
): Promise<{ publicUrl?: string; error?: string }> {
  const extension = blob.type === "image/png" ? "png" : "jpg";
  const path = `${userId}/${type}-${Date.now()}.${extension}`;

  const { error: uploadError } = await supabase.storage
    .from(PROFILE_STORAGE_BUCKET)
    .upload(path, blob, {
      cacheControl: "3600",
      upsert: true,
      contentType: blob.type || "image/jpeg",
    });

  if (uploadError) return { error: uploadError.message };

  const { data } = supabase.storage.from(PROFILE_STORAGE_BUCKET).getPublicUrl(path);

  return { publicUrl: data.publicUrl };
}
