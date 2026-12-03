export const HEIF_MIMES = [
  "image/heic",
  "image/heif",
  "image/heic-sequence",
  "image/heif-sequence",
] as const;

export type HeifMime = (typeof HEIF_MIMES)[number];
export const MAX_HEIF_FILE_BYTES = 25 * 1024 * 1024;

export function isHeifMime(mime: string): mime is HeifMime {
  return (HEIF_MIMES as readonly string[]).includes(mime.toLowerCase());
}

export function identifyHeif(bytes: Uint8Array): HeifMime | undefined {
  if (
    bytes.length < 16 ||
    String.fromCharCode(...bytes.subarray(4, 8)) !== "ftyp"
  )
    return;
  const size = new DataView(
    bytes.buffer,
    bytes.byteOffset,
    bytes.byteLength,
  ).getUint32(0);
  if (size < 16 || size > bytes.length || size % 4 !== 0) return;
  const major = String.fromCharCode(...bytes.subarray(8, 12));
  const brands = new Set([major]);
  for (let offset = 16; offset < size; offset += 4) {
    brands.add(String.fromCharCode(...bytes.subarray(offset, offset + 4)));
  }
  if (brands.has("avif") || brands.has("avis")) return;
  if (["hevc", "hevx", "hevm", "hevs"].includes(major))
    return "image/heic-sequence";
  if (["heic", "heix", "heim", "heis"].some((brand) => brands.has(brand)))
    return "image/heic";
  if (major === "msf1") return "image/heif-sequence";
  if (brands.has("mif1")) return "image/heif";
}
