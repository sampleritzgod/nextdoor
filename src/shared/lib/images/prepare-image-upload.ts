const UPLOAD_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
const MAX_DIMENSION = 1920;
const JPEG_QUALITY = 0.85;

function asFile(file: File | Blob, fallbackName = "upload.jpg") {
  if (file instanceof File) return file;
  return new File([file], fallbackName, { type: file.type || "image/jpeg" });
}

function isHeic(file: File) {
  const type = file.type.toLowerCase();
  const name = file.name.toLowerCase();
  return (
    type === "image/heic" ||
    type === "image/heif" ||
    name.endsWith(".heic") ||
    name.endsWith(".heif")
  );
}

async function convertHeicToJpeg(file: File): Promise<File> {
  const { default: heic2any } = await import("heic2any");
  const result = await heic2any({
    blob: file,
    toType: "image/jpeg",
    quality: JPEG_QUALITY,
  });

  const blob = Array.isArray(result) ? result[0] : result;
  if (!(blob instanceof Blob)) {
    throw new Error("Could not convert HEIC image. Try exporting as JPEG from Photos.");
  }

  const baseName = file.name.replace(/\.[^.]+$/, "") || "photo";
  return new File([blob], `${baseName}.jpg`, { type: "image/jpeg" });
}

async function resizeToJpeg(file: File): Promise<File> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_DIMENSION / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) {
    bitmap.close();
    throw new Error("Could not process image.");
  }

  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (next) => (next ? resolve(next) : reject(new Error("Could not compress image."))),
      "image/jpeg",
      JPEG_QUALITY,
    );
  });

  const baseName = file.name.replace(/\.[^.]+$/, "") || "photo";
  return new File([blob], `${baseName}.jpg`, { type: "image/jpeg" });
}

/**
 * Normalizes uploads for Supabase storage buckets (jpeg/png/webp/gif only).
 * Converts HEIC/HEIF (common on Mac/iPhone) to JPEG and compresses large files.
 */
export async function prepareImageForUpload(file: File | Blob): Promise<File> {
  const input = asFile(file);

  if (isHeic(input)) {
    return resizeToJpeg(await convertHeicToJpeg(input));
  }

  if (UPLOAD_MIME_TYPES.has(input.type)) {
    if (input.type === "image/gif" && input.size < 2_000_000) {
      return input;
    }

    try {
      return await resizeToJpeg(input);
    } catch {
      return input;
    }
  }

  try {
    return await resizeToJpeg(input);
  } catch {
    throw new Error(
      "Unsupported image format. Use JPEG, PNG, WebP, GIF, or HEIC from your camera.",
    );
  }
}
