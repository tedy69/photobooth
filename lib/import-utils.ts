import { blobToDataUrl } from "@/storage/migration";
import {
  HEIF_MIMES,
  identifyHeif,
  isHeifMime,
  MAX_HEIF_FILE_BYTES,
} from "./heif-format";

export const SUPPORTED_IMPORT_MIMES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  ...HEIF_MIMES,
] as const;
export const PHOTO_IMPORT_ACCEPT = [
  ...SUPPORTED_IMPORT_MIMES,
  ".heic",
  ".heif",
].join(",");

export const MAX_IMPORT_FILE_BYTES = 30 * 1024 * 1024; // 30 MB
export const MAX_IMPORT_DIMENSION = 2400;

export interface ImportedPhotoResult {
  src: string;
  blob: Blob;
  width: number;
  height: number;
  originalName: string;
  original: File;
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
  signal?: AbortSignal,
): Promise<ImportedPhotoResult> {
  signal?.throwIfAborted();
  if (file.size === 0) throw new Error("File is empty.");
  if (file.size > MAX_IMPORT_FILE_BYTES) {
    throw new Error("Image exceeds the 30 MB file size limit.");
  }
  const heif = identifyHeif(
    new Uint8Array(await file.slice(0, 4096).arrayBuffer()),
  );
  signal?.throwIfAborted();
  if (!heif && isHeifMime(file.type))
    throw new Error("Invalid HEIC or HEIF container.");
  if (!heif && !isSupportedImportMime(file.type)) {
    throw new Error("Use a JPEG, PNG, WebP, AVIF, HEIC, or HEIF photo.");
  }
  if (heif && file.size > MAX_HEIF_FILE_BYTES)
    throw new Error("HEIC photos must be 25 MB or smaller.");
  const original =
    heif && !isHeifMime(file.type)
      ? new File([file], file.name, {
          type: heif,
          lastModified: file.lastModified,
        })
      : file;

  let width = 0;
  let height = 0;
  let bitmap: ImageBitmap | null = null;
  let fallbackImg: HTMLImageElement | null = null;
  let tempUrl: string | null = null;

  try {
    if (typeof createImageBitmap === "function") {
      try {
        bitmap = await createImageBitmap(original, {
          imageOrientation: "from-image",
        });
      } catch {
        try {
          bitmap = await createImageBitmap(original);
        } catch {
          // Some browsers decode formats in HTML images before ImageBitmap supports them.
        }
      }
    }
    if (bitmap) {
      width = bitmap.width;
      height = bitmap.height;
    } else {
      signal?.throwIfAborted();
      tempUrl = URL.createObjectURL(original);
      try {
        fallbackImg = await loadImage(tempUrl, signal);
      } catch (error) {
        signal?.throwIfAborted();
        if (!heif) throw error;
        const { decodeHeifInWorker } = await import("./heif-decoder");
        const decoded = await decodeHeifInWorker(
          original,
          maxDimension,
          signal,
        );
        const src = await blobToDataUrl(decoded.blob);
        signal?.throwIfAborted();
        return { ...decoded, src, original, originalName: original.name };
      }
      width = fallbackImg.naturalWidth || fallbackImg.width;
      height = fallbackImg.naturalHeight || fallbackImg.height;
    }

    signal?.throwIfAborted();
    if (width <= 0 || height <= 0) {
      throw new Error("Image has invalid dimensions.");
    }
    if (
      heif &&
      (width * height > 50_000_000 || Math.max(width, height) > 16_384)
    ) {
      throw new Error("HEIC image dimensions exceed the local decoding limit.");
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
      !heif && (file.type === "image/png" || file.type === "image/webp")
        ? "image/png"
        : "image/jpeg";
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, outMime, 0.94),
    );
    if (!blob) throw new Error("Failed to encode imported image.");
    const src = await blobToDataUrl(blob);
    canvas.width = 0;
    canvas.height = 0;
    signal?.throwIfAborted();

    return {
      src,
      blob,
      width: targetW,
      height: targetH,
      originalName: original.name,
      original,
    };
  } finally {
    bitmap?.close();
    if (tempUrl) URL.revokeObjectURL(tempUrl);
  }
}

function loadImage(
  url: string,
  signal?: AbortSignal,
): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    const cleanup = () => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", cancel);
      image.onload = image.onerror = null;
    };
    const cancel = () => {
      cleanup();
      image.src = "";
      reject(signal?.reason ?? new DOMException("Cancelled", "AbortError"));
    };
    const fail = () => {
      cleanup();
      image.src = "";
      reject(new Error("Could not decode image file."));
    };
    const timer = setTimeout(fail, 10_000);
    signal?.addEventListener("abort", cancel, { once: true });
    image.onload = () => {
      cleanup();
      resolve(image);
    };
    image.onerror = fail;
    image.src = url;
  });
}
