import { blobToDataUrl } from "@/storage/migration";

export const SUPPORTED_IMPORT_MIMES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
] as const;

export const MAX_IMPORT_FILE_BYTES = 30 * 1024 * 1024; // 30 MB
export const MAX_IMPORT_DIMENSION = 2400;

export interface ImportedPhotoResult {
  src: string;
  blob: Blob;
  width: number;
  height: number;
  originalName: string;
}

export function isSupportedImportMime(type: string): boolean {
  return (SUPPORTED_IMPORT_MIMES as readonly string[]).includes(
    type.toLowerCase(),
  );
}

/**
 * Validates, decodes (respecting EXIF orientation via createImageBitmap where supported),
 * downsamples oversized images safely, and returns a local Blob + data URL without network uploads.
 */
export async function processImportedPhotoFile(
  file: File,
  maxDimension = MAX_IMPORT_DIMENSION,
): Promise<ImportedPhotoResult> {
  if (!isSupportedImportMime(file.type)) {
    throw new Error(
      `Unsupported image format (${file.type || "unknown"}). Use JPEG, PNG, WebP, or AVIF.`,
    );
  }
  if (file.size === 0) {
    throw new Error("File is empty.");
  }
  if (file.size > MAX_IMPORT_FILE_BYTES) {
    throw new Error("Image exceeds the 30 MB file size limit.");
  }

  let width = 0;
  let height = 0;
  let bitmap: ImageBitmap | null = null;
  let fallbackImg: HTMLImageElement | null = null;
  let tempUrl: string | null = null;

  try {
    if (typeof createImageBitmap === "function") {
      try {
        bitmap = await createImageBitmap(file, {
          imageOrientation: "from-image",
        });
      } catch {
        try {
          bitmap = await createImageBitmap(file);
        } catch {
          // Some browsers decode formats in HTML images before ImageBitmap supports them.
        }
      }
    }
    if (bitmap) {
      width = bitmap.width;
      height = bitmap.height;
    } else {
      tempUrl = URL.createObjectURL(file);
      fallbackImg = await new Promise<HTMLImageElement>((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error("Could not decode image file."));
        img.src = tempUrl!;
      });
      width = fallbackImg.naturalWidth || fallbackImg.width;
      height = fallbackImg.naturalHeight || fallbackImg.height;
    }

    if (width <= 0 || height <= 0) {
      throw new Error("Image has invalid dimensions.");
    }

    const scale = Math.min(1, maxDimension / Math.max(width, height));
    const targetW = Math.max(1, Math.round(width * scale));
    const targetH = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unavailable for image import.");

    if (bitmap) {
      ctx.drawImage(bitmap, 0, 0, targetW, targetH);
    } else if (fallbackImg) {
      ctx.drawImage(fallbackImg, 0, 0, targetW, targetH);
    }

    const outMime =
      file.type === "image/png" || file.type === "image/webp"
        ? "image/png"
        : "image/jpeg";
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, outMime, 0.94),
    );
    if (!blob) throw new Error("Failed to encode imported image.");
    const src = await blobToDataUrl(blob);

    return {
      src,
      blob,
      width: targetW,
      height: targetH,
      originalName: file.name,
    };
  } finally {
    bitmap?.close();
    if (tempUrl) URL.revokeObjectURL(tempUrl);
  }
}
