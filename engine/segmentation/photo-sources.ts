import type { PhotoSegmentationConfig, PhotoSlot } from "@/types/studio";

const segmentationSourceKeys = [
  "originalSrc",
  "maskAssetId",
  "backgroundSrc",
] as const;

export function originalPhotoSource(photo: PhotoSlot): string {
  // Old vignette projects used maskAssetId to hold the original photo.
  return (
    photo.segmentation?.originalSrc ??
    photo.segmentation?.maskAssetId ??
    photo.src
  );
}

export function segmentationSources(config?: PhotoSegmentationConfig) {
  return segmentationSourceKeys.flatMap((key) => {
    const source = config?.[key];
    return source ? [source] : [];
  });
}

export async function mapSegmentationSources(
  config: PhotoSegmentationConfig | undefined,
  map: (source: string) => string | Promise<string>,
): Promise<PhotoSegmentationConfig | undefined> {
  if (!config) return;
  const copied = { ...config };
  for (const key of segmentationSourceKeys) {
    const source = config[key];
    if (source) copied[key] = await map(source);
  }
  return copied;
}
