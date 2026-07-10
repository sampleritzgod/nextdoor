const MAX_DIMENSION = 1920;
const AVATAR_SIZE = 512;
const COVER_WIDTH = 1600;
const COVER_HEIGHT = 600;
const JPEG_QUALITY = 0.85;

export type CropArea = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export async function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.decoding = "async";
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error("Failed to load image"));
      image.src = url;
    });
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function getCroppedCanvas(
  image: HTMLImageElement,
  crop: CropArea,
  outputWidth: number,
  outputHeight: number,
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = outputWidth;
  canvas.height = outputHeight;

  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas not supported");

  ctx.drawImage(
    image,
    crop.x,
    crop.y,
    crop.width,
    crop.height,
    0,
    0,
    outputWidth,
    outputHeight,
  );

  return canvas;
}

export async function compressCanvas(
  canvas: HTMLCanvasElement,
  mimeType = "image/jpeg",
  quality = JPEG_QUALITY,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Compression failed"))),
      mimeType,
      quality,
    );
  });
}

export async function processProfileImage(
  file: File,
  type: "avatar" | "cover",
  crop?: CropArea,
): Promise<Blob> {
  const image = await loadImageFromFile(file);
  const scale = Math.min(1, MAX_DIMENSION / Math.max(image.width, image.height));

  const scaledWidth = Math.round(image.width * scale);
  const scaledHeight = Math.round(image.height * scale);

  const staging = document.createElement("canvas");
  staging.width = scaledWidth;
  staging.height = scaledHeight;
  const stagingCtx = staging.getContext("2d");
  if (!stagingCtx) throw new Error("Canvas not supported");
  stagingCtx.drawImage(image, 0, 0, scaledWidth, scaledHeight);

  const area = crop ?? {
    x: 0,
    y: 0,
    width: scaledWidth,
    height: scaledHeight,
  };

  const outputWidth = type === "avatar" ? AVATAR_SIZE : COVER_WIDTH;
  const outputHeight = type === "avatar" ? AVATAR_SIZE : COVER_HEIGHT;

  const stagingImage = new Image();
  stagingImage.src = staging.toDataURL();
  await new Promise<void>((resolve) => {
    stagingImage.onload = () => resolve();
  });

  const output = getCroppedCanvas(stagingImage, area, outputWidth, outputHeight);

  return compressCanvas(output);
}

export function getDefaultCrop(
  width: number,
  height: number,
  type: "avatar" | "cover",
): CropArea {
  if (type === "avatar") {
    const size = Math.min(width, height);
    return {
      x: (width - size) / 2,
      y: (height - size) / 2,
      width: size,
      height: size,
    };
  }

  const targetRatio = COVER_WIDTH / COVER_HEIGHT;
  const currentRatio = width / height;

  if (currentRatio > targetRatio) {
    const cropWidth = height * targetRatio;
    return { x: (width - cropWidth) / 2, y: 0, width: cropWidth, height };
  }

  const cropHeight = width / targetRatio;
  return { x: 0, y: (height - cropHeight) / 2, width, height: cropHeight };
}
