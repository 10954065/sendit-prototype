"use client";

/** Phones hand us 5 to 20 MB camera files; past this we refuse before decoding. */
export const MAX_SOURCE_BYTES = 30 * 1024 * 1024;

export class PhotoError extends Error {}

/**
 * Some Android pickers report an empty MIME type and iPhones send HEIC, so we
 * accept anything image-like (or untyped) and let decoding decide.
 */
export function looksLikeImage(file: File): boolean {
  return file.type === "" || file.type.startsWith("image/");
}

export interface DecodedPhoto {
  source: CanvasImageSource;
  width: number;
  height: number;
  release: () => void;
}

async function decodeWithImageElement(file: Blob): Promise<DecodedPhoto> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    return { source: img, width: img.naturalWidth, height: img.naturalHeight, release: () => URL.revokeObjectURL(url) };
  } catch (e) {
    URL.revokeObjectURL(url);
    throw e;
  }
}

/** createImageBitmap first (fast, applies EXIF rotation); <img> fallback covers Safari's HEIC. */
export async function decodePhoto(file: File): Promise<DecodedPhoto> {
  if (!looksLikeImage(file)) throw new PhotoError("That file isn't a photo. Choose a picture from your gallery.");
  if (file.size > MAX_SOURCE_BYTES) throw new PhotoError("That photo is huge. Choose one under 30 MB.");
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    return { source: bitmap, width: bitmap.width, height: bitmap.height, release: () => bitmap.close() };
  } catch {
    try {
      return await decodeWithImageElement(file);
    } catch {
      throw new PhotoError("We couldn't open that photo. Try a JPEG or PNG, or take a screenshot of it.");
    }
  }
}

/** Draws the photo into a canvas no larger than `maxEdge` (fit or square cover crop). */
export function drawScaled(photo: DecodedPhoto, maxEdge: number, mode: "fit" | "square"): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new PhotoError("Your browser can't edit photos. Try updating it.");
  ctx.imageSmoothingQuality = "high";
  if (mode === "square") {
    canvas.width = maxEdge;
    canvas.height = maxEdge;
    const scale = Math.max(maxEdge / photo.width, maxEdge / photo.height);
    const w = photo.width * scale;
    const h = photo.height * scale;
    ctx.drawImage(photo.source, (maxEdge - w) / 2, (maxEdge - h) / 2, w, h);
    return canvas;
  }
  const scale = Math.min(1, maxEdge / Math.max(photo.width, photo.height));
  canvas.width = Math.max(1, Math.round(photo.width * scale));
  canvas.height = Math.max(1, Math.round(photo.height * scale));
  ctx.drawImage(photo.source, 0, 0, canvas.width, canvas.height);
  return canvas;
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

/** WebP where supported; older Safari silently returns PNG for WebP, so fall back to JPEG. */
export async function encodeForUpload(canvas: HTMLCanvasElement, quality = 0.85): Promise<Blob> {
  const webp = await toBlob(canvas, "image/webp", quality);
  if (webp && webp.type === "image/webp") return webp;
  const jpeg = await toBlob(canvas, "image/jpeg", quality);
  if (jpeg) return jpeg;
  throw new PhotoError("Couldn't prepare that photo. Try another one.");
}
