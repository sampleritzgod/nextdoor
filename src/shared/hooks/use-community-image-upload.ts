"use client";

import { useState } from "react";

import type { ContentMediaBucket } from "@/shared/lib/supabase/storage";
import { createMediaRecord, uploadCommunityImage } from "@/shared/lib/supabase/storage";
import { prepareImageForUpload } from "@/shared/lib/images/prepare-image-upload";
import { createClient } from "@/shared/lib/supabase/client";

type UploadParams = {
  file: File;
  bucket: ContentMediaBucket;
  communityId: string;
  userId: string;
  prefix?: string;
};

export function useCommunityImageUpload() {
  const [progress, setProgress] = useState<number | null>(null);

  async function uploadImage(params: UploadParams): Promise<{ mediaId: string; publicUrl: string }> {
    setProgress(10);
    const supabase = createClient();
    const blob = await prepareImageForUpload(params.file);

    const uploadResult = await uploadCommunityImage(supabase, {
      bucket: params.bucket,
      userId: params.userId,
      communityId: params.communityId,
      blob,
      prefix: params.prefix,
    });

    if (!uploadResult.success) {
      setProgress(null);
      throw new Error(uploadResult.error);
    }

    setProgress(70);

    const mediaResult = await createMediaRecord(supabase, {
      communityId: params.communityId,
      storagePath: uploadResult.data.storagePath,
      publicUrl: uploadResult.data.publicUrl,
      mimeType: blob.type || "image/jpeg",
      fileSizeBytes: blob.size,
    });

    if (!mediaResult.success) {
      setProgress(null);
      throw new Error(mediaResult.error);
    }

    setProgress(100);
    return { mediaId: mediaResult.data.id, publicUrl: uploadResult.data.publicUrl };
  }

  function resetProgress() {
    setProgress(null);
  }

  return { uploadImage, progress, resetProgress };
}
