import {
  Canvas,
  StaticCanvas,
  type FabricObject,
} from "fabric";
import type { Template } from "@/components/template-selector";
import {
  exportStudioDocumentBlob,
  loadImageCached,
  renderStudioDocument,
} from "@/engine/rendering/fabric-renderer";
import { studioDocumentFromLegacyComposition } from "@/engine/composition/document";
import { blobToDataUrl } from "@/storage/migration";

export interface StickerPlacement {
  id: string;
  stickerId: string;
  src: string;
  name: string;
  x: number;
  y: number;
  size: number;
  rotation: number;
}

export interface Composition {
  template: Template;
  photos: string[];
  backgroundId: string;
  frameId: string;
  stickers: StickerPlacement[];
}

export interface Slot {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function templateGeometry(template: Template) {
  const width = template.layout === "vertical" ? 600 : 1200;
  const height = Math.round(width / template.aspectRatio);
  const margin = Math.round(width * 0.045);
  const gap = Math.round(width * 0.025);
  const columns = template.layout === "grid" ? 2 : 1;
  const rows = Math.ceil(template.photoCount / columns);
  const footer = Math.round(width * 0.12);
  const slotWidth = (width - margin * 2 - gap * (columns - 1)) / columns;
  const slotHeight = (height - margin * 2 - footer - gap * (rows - 1)) / rows;
  const slots = Array.from({ length: template.photoCount }, (_, i) => ({
    x: margin + (i % columns) * (slotWidth + gap),
    y: margin + Math.floor(i / columns) * (slotHeight + gap),
    width: slotWidth,
    height: slotHeight,
  }));
  return { width, height, margin, footer, slots };
}

export function coverCrop(imageWidth: number, imageHeight: number, slot: Slot) {
  const scale = Math.max(slot.width / imageWidth, slot.height / imageHeight);
  return {
    scale,
    cropX: (imageWidth - slot.width / scale) / 2,
    cropY: (imageHeight - slot.height / scale) / 2,
    width: slot.width / scale,
    height: slot.height / scale,
  };
}

export function normalizeSticker(
  placement: StickerPlacement,
  width: number,
  height: number,
) {
  return {
    ...placement,
    x: Math.max(0, Math.min(width, placement.x)),
    y: Math.max(0, Math.min(height, placement.y)),
    size: Math.max(30, Math.min(width, placement.size)),
    rotation: ((placement.rotation % 360) + 360) % 360,
  };
}

export function loadImage(
  src: string,
  signal?: AbortSignal,
): Promise<HTMLImageElement> {
  return loadImageCached(src, signal);
}

export type StickerObject = FabricObject & { placementId?: string };

export async function renderComposition(
  canvas: Canvas | StaticCanvas,
  composition: Composition,
  signal?: AbortSignal,
  interactive = false,
) {
  const doc = studioDocumentFromLegacyComposition(composition);
  return renderStudioDocument(canvas, doc, { signal, interactive });
}

export async function exportComposition(
  composition: Composition,
  format: "png" | "jpeg",
  signal?: AbortSignal,
) {
  const doc = studioDocumentFromLegacyComposition(composition);
  const { blob } = await exportStudioDocumentBlob(doc, {
    format,
    quality: 0.95,
    signal,
  });
  return blobToDataUrl(blob);
}

export function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadImage(data: string, name: string) {
  const link = document.createElement("a");
  link.href = data;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
}
