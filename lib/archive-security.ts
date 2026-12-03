import { identifyHeif, isHeifMime } from "./heif-format";

/**
 * Security guards for importing project archives (.zip) and JSON templates.
 * Prevents zip-slip path traversal, zip bombs, oversized entries, and invalid MIME payloads.
 */
export const MAX_ARCHIVE_BYTES = 80 * 1024 * 1024; // 80 MB compressed
export const MAX_UNCOMPRESSED_BYTES = 160 * 1024 * 1024; // 160 MB total
export const MAX_ARCHIVE_ENTRIES = 250;
export const MAX_SINGLE_ENTRY_BYTES = 25 * 1024 * 1024; // 25 MB per file

export function isSafeArchivePath(entryPath: string): boolean {
  if (!entryPath || typeof entryPath !== "string") return false;
  if (entryPath.includes("\0") || entryPath.includes("\\")) return false;
  if (entryPath.startsWith("/") || /^[a-zA-Z]:/.test(entryPath)) return false;
  const segments = entryPath.split("/").filter(Boolean);
  if (segments.length === 0) return false;
  return segments.every((segment) => segment !== "." && segment !== "..");
}

export function validateArchiveEntryMap(
  entries: Record<string, Uint8Array>,
): void {
  const keys = Object.keys(entries);
  if (keys.length === 0) {
    throw new Error("Archive is empty");
  }
  if (keys.length > MAX_ARCHIVE_ENTRIES) {
    throw new Error("Archive contains too many entries");
  }
  let totalSize = 0;
  for (const key of keys) {
    if (!isSafeArchivePath(key)) {
      throw new Error(`Unsafe archive path detected: ${key}`);
    }
    const bytes = entries[key];
    if (bytes.byteLength > MAX_SINGLE_ENTRY_BYTES) {
      throw new Error(`Archive entry exceeds size limit: ${key}`);
    }
    totalSize += bytes.byteLength;
    if (totalSize > MAX_UNCOMPRESSED_BYTES) {
      throw new Error("Archive total uncompressed size exceeds limit");
    }
  }
}

export function isAllowedImageMagicBytes(
  bytes: Uint8Array,
  declaredMime?: string,
): boolean {
  if (bytes.length < 4) return false;
  // PNG: 89 50 4E 47
  const isPng =
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47;
  // JPEG: FF D8 FF
  const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  // WebP: RIFF....WEBP
  const isWebp =
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50;
  // GIF: GIF8
  const isGif =
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x38;
  const isAvif = bytes.length >= 12 &&
    String.fromCharCode(...bytes.subarray(4, 12)).match(/^ftyp(avi[fs])$/) !== null;

  if (declaredMime === "image/png") return isPng;
  if (declaredMime === "image/jpeg") return isJpeg;
  if (declaredMime === "image/webp") return isWebp;
  if (declaredMime === "image/gif") return isGif;
  if (declaredMime === "image/avif") return isAvif;
  if (declaredMime && isHeifMime(declaredMime)) return Boolean(identifyHeif(bytes));
  return !declaredMime && (isPng || isJpeg || isWebp || isGif || isAvif);
}
