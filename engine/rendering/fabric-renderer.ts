import {
  Canvas,
  Circle,
  FabricImage,
  FabricText,
  Gradient,
  Group,
  Path,
  Pattern,
  Rect,
  Shadow,
  StaticCanvas,
  type FabricObject,
  type TFiller,
} from "fabric";
import { backgrounds, frames } from "@/lib/backgrounds";
import { getStudioTemplate } from "@/engine/composition/templates";
import { resolveTemplateGeometry } from "@/engine/composition/document";
import {
  hashFilterConfig,
  isNeutralFilterConfig,
  renderFilteredImageToCanvas,
} from "@/engine/filters/pipeline";
import type {
  BackgroundConfig,
  BrandingConfig,
  DrawingLayer,
  PhotoSlot,
  SlotGeometry,
  StudioDocument,
  StudioLayer,
  StudioTemplate,
  TextLayer,
} from "@/types/studio";

export type StudioFabricObject = FabricObject & {
  studioLayerId?: string;
  studioRole?: "background-frame" | "photo" | "photo-border" | "branding" | "layer";
};

// Bounded LRU image cache so interactive edits never re-decode unchanged assets
const MAX_IMAGE_CACHE = 48;
const imageCache = new Map<string, HTMLImageElement>();

// Bounded filtered-canvas cache keyed by (src + filterHash)
const MAX_FILTER_CACHE = 24;
const filteredCanvasCache = new Map<string, HTMLCanvasElement>();

function setLru<K, V>(map: Map<K, V>, key: K, value: V, limit: number) {
  if (map.has(key)) map.delete(key);
  map.set(key, value);
  if (map.size > limit) {
    const oldest = map.keys().next().value;
    if (oldest !== undefined) map.delete(oldest);
  }
}

export function clearRenderCaches(): void {
  imageCache.clear();
  filteredCanvasCache.clear();
}

export function loadImageCached(
  src: string,
  signal?: AbortSignal,
): Promise<HTMLImageElement> {
  const cached = imageCache.get(src);
  if (cached && cached.complete && cached.naturalWidth > 0) {
    setLru(imageCache, src, cached, MAX_IMAGE_CACHE);
    return Promise.resolve(cached);
  }
  return new Promise((resolve, reject) => {
    const img = new Image();
    const cleanup = () => {
      clearTimeout(timer);
      img.onload = null;
      img.onerror = null;
      signal?.removeEventListener("abort", abort);
    };
    const abort = () => {
      cleanup();
      img.src = "";
      reject(new DOMException("Cancelled", "AbortError"));
    };
    const timer = setTimeout(() => {
      cleanup();
      img.src = "";
      reject(new Error("Image load timeout"));
    }, 10000);
    img.onload = () => {
      cleanup();
      setLru(imageCache, src, img, MAX_IMAGE_CACHE);
      resolve(img);
    };
    img.onerror = () => {
      cleanup();
      reject(new Error(`Image could not load: ${src.slice(0, 64)}`));
    };
    signal?.addEventListener("abort", abort, { once: true });
    if (signal?.aborted) {
      abort();
      return;
    }
    img.src = src;
  });
}

export function computeSlotCrop(
  imageWidth: number,
  imageHeight: number,
  slot: SlotGeometry,
  zoom = 1,
  offsetX = 0,
  offsetY = 0,
) {
  const baseScale = Math.max(slot.width / imageWidth, slot.height / imageHeight);
  const safeZoom = Math.max(1, Math.min(5, zoom));
  const scale = baseScale * safeZoom;
  const cropW = slot.width / scale;
  const cropH = slot.height / scale;
  const maxPanX = Math.max(0, (imageWidth - cropW) / 2);
  const maxPanY = Math.max(0, (imageHeight - cropH) / 2);
  const centerX = (imageWidth - cropW) / 2;
  const centerY = (imageHeight - cropH) / 2;

  return {
    scale,
    cropX: Math.max(0, Math.min(imageWidth - cropW, centerX - offsetX * maxPanX)),
    cropY: Math.max(0, Math.min(imageHeight - cropH, centerY - offsetY * maxPanY)),
    width: cropW,
    height: cropH,
  };
}

function buildPatternCanvas(patternId: string): HTMLCanvasElement {
  const pattern = document.createElement("canvas");
  pattern.width = 40;
  pattern.height = 40;
  const ctx = pattern.getContext("2d");
  if (!ctx) throw new Error("Pattern unavailable");

  if (patternId === "polka-dots") {
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(0, 0, 40, 40);
    ctx.fillStyle = "#fce7f3";
    ctx.beginPath();
    ctx.arc(10, 10, 3, 0, Math.PI * 2);
    ctx.arc(30, 30, 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (patternId === "grid") {
    ctx.fillStyle = "#fffef9";
    ctx.fillRect(0, 0, 40, 40);
    ctx.strokeStyle = "#e4e4dc";
    ctx.lineWidth = 1;
    ctx.strokeRect(0.5, 0.5, 40, 40);
  } else if (patternId === "paper") {
    ctx.fillStyle = "#f5f3ec";
    ctx.fillRect(0, 0, 40, 40);
    ctx.fillStyle = "rgba(32,35,31,0.03)";
    for (let y = 0; y < 40; y += 4) {
      for (let x = (y % 8 === 0 ? 0 : 2); x < 40; x += 6) {
        ctx.fillRect(x, y, 1, 1);
      }
    }
  } else if (patternId === "film-grain") {
    ctx.fillStyle = "#252923";
    ctx.fillRect(0, 0, 40, 40);
    ctx.fillStyle = "rgba(245,243,236,0.05)";
    for (let y = 0; y < 40; y += 3) {
      for (let x = (y % 6 === 0 ? 1 : 3); x < 40; x += 5) {
        ctx.fillRect(x, y, 1, 1);
      }
    }
  } else {
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(0, 0, 40, 40);
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 14;
    for (let i = -40; i <= 80; i += 28) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 40, 40);
      ctx.stroke();
    }
  }
  return pattern;
}

function resolveBackgroundFill(
  bg: BackgroundConfig,
  width: number,
  height: number,
): string | TFiller {
  if (bg.mode === "transparent") return "transparent";
  if (bg.mode === "solid") return bg.color || "#ffffff";
  if (bg.mode === "gradient") {
    const stops =
      bg.gradientStops && bg.gradientStops.length >= 2
        ? bg.gradientStops
        : [
            { color: bg.color || "#ff9a9e", offset: 0 },
            { color: "#fecfef", offset: 1 },
          ];
    if (bg.gradientType === "radial") {
      return new Gradient({
        type: "radial",
        coords: {
          x1: width / 2,
          y1: height / 2,
          r1: 0,
          x2: width / 2,
          y2: height / 2,
          r2: Math.max(width, height) / 1.4,
        },
        colorStops: stops,
      });
    }
    const rad = ((bg.gradientAngle ?? 135) * Math.PI) / 180;
    const dx = Math.cos(rad) * (width / 2);
    const dy = Math.sin(rad) * (height / 2);
    return new Gradient({
      type: "linear",
      coords: {
        x1: width / 2 - dx,
        y1: height / 2 - dy,
        x2: width / 2 + dx,
        y2: height / 2 + dy,
      },
      colorStops: stops,
    });
  }
  if (bg.mode === "pattern" || bg.mode === "texture") {
    return new Pattern({
      source: buildPatternCanvas(bg.patternId || bg.presetId || "paper"),
      repeat: "repeat",
    });
  }

  // Preset mode
  const preset =
    backgrounds.find((item) => item.id === bg.presetId) ?? backgrounds[0];
  if (preset.type === "color") return preset.value;
  if (preset.type === "gradient") {
    const colors = [
      ...preset.value.matchAll(/(#[a-f\d]{6})\s+(\d+)%/gi),
    ].map((match) => ({ color: match[1], offset: Number(match[2]) / 100 }));
    return new Gradient({
      type: "linear",
      coords: { x1: 0, y1: 0, x2: width, y2: height },
      colorStops: colors,
    });
  }
  return new Pattern({
    source: buildPatternCanvas(preset.id),
    repeat: "repeat",
  });
}

export function formatBrandingText(branding: BrandingConfig): string {
  if (!branding.enabled) return "";
  const parts: string[] = [];
  if (branding.text.trim()) parts.push(branding.text.trim());
  if (branding.showDate) {
    if (branding.customDate?.trim()) {
      parts.push(branding.customDate.trim());
    } else {
      const now = new Date();
      if (branding.dateFormat === "iso") {
        parts.push(now.toISOString().slice(0, 10));
      } else if (branding.dateFormat === "dot") {
        const y = now.getFullYear();
        const m = String(now.getMonth() + 1).padStart(2, "0");
        const d = String(now.getDate()).padStart(2, "0");
        parts.push(`${y}.${m}.${d}`);
      } else if (branding.dateFormat === "long") {
        parts.push(
          now.toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
          }),
        );
      } else {
        parts.push(now.toLocaleDateString("en-US"));
      }
    }
  }
  return parts.join(" · ");
}

function getFilteredSource(
  image: HTMLImageElement,
  slot: PhotoSlot,
): HTMLImageElement | HTMLCanvasElement {
  if (isNeutralFilterConfig(slot.filters)) return image;
  const cacheKey = `${slot.src}::${hashFilterConfig(slot.filters)}`;
  const cached = filteredCanvasCache.get(cacheKey);
  if (cached) {
    setLru(filteredCanvasCache, cacheKey, cached, MAX_FILTER_CACHE);
    return cached;
  }
  const filtered = renderFilteredImageToCanvas(image, slot.filters);
  setLru(filteredCanvasCache, cacheKey, filtered, MAX_FILTER_CACHE);
  return filtered;
}

function buildDrawingLayerObject(
  layer: DrawingLayer,
  interactive: boolean,
): StudioFabricObject {
  const paths: FabricObject[] = [];
  for (const stroke of layer.strokes) {
    if (stroke.points.length < 2) continue;
    let d = `M ${stroke.points[0].x} ${stroke.points[0].y}`;
    for (let i = 1; i < stroke.points.length; i++) {
      const p0 = stroke.points[i - 1];
      const p1 = stroke.points[i];
      const midX = (p0.x + p1.x) / 2;
      const midY = (p0.y + p1.y) / 2;
      d += ` Q ${p0.x} ${p0.y} ${midX} ${midY}`;
    }
    const last = stroke.points[stroke.points.length - 1];
    d += ` L ${last.x} ${last.y}`;
    const path = new Path(d, {
      fill: "",
      stroke: stroke.tool === "eraser" ? "#ffffff" : stroke.color,
      strokeWidth: stroke.width,
      strokeLineCap: "round",
      strokeLineJoin: "round",
      opacity: stroke.tool === "highlighter" ? Math.min(0.45, stroke.opacity) : stroke.opacity,
      selectable: false,
      evented: false,
    });
    paths.push(path);
  }
  const group = new Group(paths, {
    left: layer.x,
    top: layer.y,
    angle: layer.rotation,
    opacity: layer.opacity,
    visible: layer.visible,
    selectable: interactive && !layer.locked,
    evented: interactive && !layer.locked,
  }) as StudioFabricObject;
  group.studioLayerId = layer.id;
  group.studioRole = "layer";
  return group;
}

function buildTextLayerObject(
  layer: TextLayer,
  interactive: boolean,
): StudioFabricObject {
  const textObj = new FabricText(layer.text || " ", {
    originX: "center",
    originY: "center",
    left: layer.x,
    top: layer.y,
    angle: layer.rotation,
    opacity: layer.opacity,
    visible: layer.visible,
    fontFamily: layer.fontFamily,
    fontSize: layer.fontSize,
    fontWeight: layer.fontWeight,
    fontStyle: layer.fontStyle,
    underline: layer.underline,
    charSpacing: layer.letterSpacing * 10,
    lineHeight: layer.lineHeight,
    textAlign: layer.textAlign,
    fill: layer.color,
    backgroundColor: layer.backgroundColor || "",
    stroke: layer.strokeWidth ? layer.strokeColor || "#ffffff" : undefined,
    strokeWidth: layer.strokeWidth ?? 0,
    shadow: layer.shadowBlur
      ? new Shadow({
          color: layer.shadowColor || "rgba(0,0,0,0.35)",
          blur: layer.shadowBlur,
          offsetX: 2,
          offsetY: 2,
        })
      : undefined,
    selectable: interactive && !layer.locked,
    evented: interactive && !layer.locked,
    cornerSize: 16,
    touchCornerSize: 28,
    transparentCorners: false,
    cornerColor: "#20231f",
    borderColor: "#20231f",
  }) as StudioFabricObject;
  textObj.studioLayerId = layer.id;
  textObj.studioRole = "layer";
  return textObj;
}

function buildLayerObjectSync(
  layer: StudioLayer,
  loadedAssets: Map<string, HTMLImageElement>,
  canvasWidth: number,
  canvasHeight: number,
  interactive: boolean,
): StudioFabricObject | null {
  if (layer.type === "text") {
    return buildTextLayerObject(layer, interactive);
  }
  if (layer.type === "drawing") {
    return buildDrawingLayerObject(layer, interactive);
  }
  if (layer.type === "shape") {
    const common = {
      originX: "center" as const,
      originY: "center" as const,
      left: layer.x,
      top: layer.y,
      angle: layer.rotation,
      opacity: layer.opacity,
      visible: layer.visible,
      fill: layer.fill,
      stroke: layer.stroke,
      strokeWidth: layer.strokeWidth,
      selectable: interactive && !layer.locked,
      evented: interactive && !layer.locked,
      cornerColor: "#20231f",
      borderColor: "#20231f",
    };
    const obj =
      layer.shape === "circle"
        ? new Circle({ ...common, radius: layer.width / 2 })
        : new Rect({
            ...common,
            width: layer.width,
            height: layer.height,
            rx: layer.borderRadius ?? 0,
            ry: layer.borderRadius ?? 0,
          });
    const tagged = obj as StudioFabricObject;
    tagged.studioLayerId = layer.id;
    tagged.studioRole = "layer";
    return tagged;
  }
  if (layer.type === "sticker" || layer.type === "image") {
    const img = loadedAssets.get(layer.src);
    if (!img) return null;
    const targetWidth = layer.type === "sticker" ? layer.size : layer.width * layer.scale;
    const scale = targetWidth / (img.width || 100);
    const boundedX = Math.max(0, Math.min(canvasWidth, layer.x));
    const boundedY = Math.max(0, Math.min(canvasHeight, layer.y));
    const obj = new FabricImage(img, {
      originX: "center",
      originY: "center",
      left: boundedX,
      top: boundedY,
      scaleX: scale,
      scaleY: scale,
      flipX: Boolean(layer.flipX),
      angle: ((layer.rotation % 360) + 360) % 360,
      opacity: layer.opacity,
      visible: layer.visible,
      selectable: interactive && !layer.locked,
      evented: interactive && !layer.locked,
      cornerSize: 18,
      touchCornerSize: 30,
      transparentCorners: false,
      cornerColor: "#20231f",
      borderColor: "#20231f",
      lockScalingFlip: true,
    }) as StudioFabricObject & { placementId?: string };
    obj.studioLayerId = layer.id;
    obj.placementId = layer.id;
    obj.studioRole = "layer";
    return obj;
  }
  return null;
}

function computeBaseSignature(doc: StudioDocument): string {
  return JSON.stringify({
    templateId: doc.templateId,
    dimensions: doc.dimensions,
    background: doc.background,
    frame: doc.settings.frame,
    branding: doc.settings.branding,
    photos: doc.photos.map((p) => ({
      src: p.src,
      transform: p.transform,
      crop: p.crop,
      filters: p.filters,
    })),
  });
}

const canvasBaseSignatures = new WeakMap<Canvas | StaticCanvas, string>();

/**
 * Renders a StudioDocument onto a Fabric Canvas or StaticCanvas.
 * Uses incremental layer updates when only layers changed (moving stickers, editing text,
 * reordering/hiding layers) instead of rebuilding the full composition from scratch.
 */
export async function renderStudioDocument(
  canvas: Canvas | StaticCanvas,
  doc: StudioDocument,
  options?: {
    signal?: AbortSignal;
    interactive?: boolean;
    customTemplates?: StudioTemplate[];
  },
): Promise<void> {
  const signal = options?.signal;
  const interactive = Boolean(options?.interactive);
  const template = getStudioTemplate(doc.templateId, options?.customTemplates);
  const geometry = resolveTemplateGeometry(
    template,
    doc.settings.frame.marginScale,
    doc.settings.frame.gapScale,
  );

  // Preload all needed assets concurrently
  const urlsToLoad = new Set<string>();
  for (const photo of doc.photos) {
    if (photo.src) urlsToLoad.add(photo.src);
  }
  for (const layer of doc.layers) {
    if ((layer.type === "sticker" || layer.type === "image") && layer.src) {
      urlsToLoad.add(layer.src);
    }
  }
  if (doc.background.mode === "image" && doc.background.imageSrc) {
    urlsToLoad.add(doc.background.imageSrc);
  }
  if (doc.settings.frame.frameId !== "none") {
    const frame = frames.find((f) => f.id === doc.settings.frame.frameId);
    if (frame?.src) urlsToLoad.add(frame.src);
  }

  const loadedEntries = await Promise.all(
    Array.from(urlsToLoad).map(async (url) => {
      const img = await loadImageCached(url, signal);
      return [url, img] as const;
    }),
  );
  if (signal?.aborted) throw new DOMException("Cancelled", "AbortError");

  const loadedAssets = new Map<string, HTMLImageElement>(loadedEntries);
  const nextBaseSig = computeBaseSignature(doc);
  const prevBaseSig = canvasBaseSignatures.get(canvas);

  if (prevBaseSig === nextBaseSig && interactive) {
    // Incremental update: keep background, frame, photos, branding untouched; reconcile only layers
    const existingObjects = canvas.getObjects() as StudioFabricObject[];
    const nonLayerObjects = existingObjects.filter(
      (obj) => obj.studioRole !== "layer",
    );
    const layerObjects = existingObjects.filter(
      (obj) => obj.studioRole === "layer",
    );
    for (const obj of layerObjects) {
      canvas.remove(obj);
    }
    for (const layer of doc.layers) {
      const built = buildLayerObjectSync(
        layer,
        loadedAssets,
        geometry.width,
        geometry.height,
        interactive,
      );
      if (built) canvas.add(built);
    }
    // Ensure non-layer base stays underneath
    nonLayerObjects.forEach((obj, idx) => {
      canvas.moveObjectTo(obj, idx);
    });
    canvas.requestRenderAll();
    return;
  }

  // Full composition rebuild
  canvas.clear();
  canvas.setDimensions({ width: geometry.width, height: geometry.height });
  canvas.backgroundColor = resolveBackgroundFill(
    doc.background,
    geometry.width,
    geometry.height,
  );

  // Optional custom background image or blurred first photo backdrop
  if (
    doc.background.mode === "image" &&
    doc.background.imageSrc &&
    loadedAssets.has(doc.background.imageSrc)
  ) {
    const bgImg = loadedAssets.get(doc.background.imageSrc)!;
    const scale = Math.max(
      geometry.width / (bgImg.width || 1),
      geometry.height / (bgImg.height || 1),
    );
    const bgObj = new FabricImage(bgImg, {
      originX: "center",
      originY: "center",
      left: geometry.width / 2,
      top: geometry.height / 2,
      scaleX: scale,
      scaleY: scale,
      selectable: false,
      evented: false,
    }) as StudioFabricObject;
    bgObj.studioRole = "background-frame";
    canvas.add(bgObj);
  } else if (
    doc.background.mode === "blurred-photo" &&
    doc.photos[0]?.src &&
    loadedAssets.has(doc.photos[0].src)
  ) {
    const srcImg = loadedAssets.get(doc.photos[0].src)!;
    const blurCanvas = renderFilteredImageToCanvas(
      srcImg,
      {
        presetId: "original",
        adjustments: {
          brightness: 5,
          contrast: -10,
          saturation: 10,
          exposure: 0,
          temperature: 0,
          tint: 0,
          highlights: 0,
          shadows: 0,
          vibrance: 0,
          gamma: 1,
          fade: 15,
          grain: 0,
          vignette: 0,
          sharpness: 0,
          blur: Math.max(8, doc.background.blurAmount ?? 14),
        },
      },
      600,
    );
    const scale = Math.max(
      geometry.width / (blurCanvas.width || 1),
      geometry.height / (blurCanvas.height || 1),
    );
    const bgObj = new FabricImage(blurCanvas, {
      originX: "center",
      originY: "center",
      left: geometry.width / 2,
      top: geometry.height / 2,
      scaleX: scale,
      scaleY: scale,
      selectable: false,
      evented: false,
    }) as StudioFabricObject;
    bgObj.studioRole = "background-frame";
    canvas.add(bgObj);
  }

  // Frame SVG sits behind photo slots so opaque fills never hide photos
  if (doc.settings.frame.frameId !== "none") {
    const frame = frames.find((f) => f.id === doc.settings.frame.frameId);
    if (frame?.src && loadedAssets.has(frame.src)) {
      const frameImg = loadedAssets.get(frame.src)!;
      const frameObj = new FabricImage(frameImg, {
        originX: "left",
        originY: "top",
        left: 0,
        top: 0,
        scaleX: geometry.width / (frameImg.width || 1),
        scaleY: geometry.height / (frameImg.height || 1),
        selectable: false,
        evented: false,
      }) as StudioFabricObject;
      frameObj.studioRole = "background-frame";
      canvas.add(frameObj);
    }
  }

  // Render photo slots
  doc.photos.forEach((photoSlot, i) => {
    const slot = geometry.slots[i];
    if (!slot) return;
    const rawImage = loadedAssets.get(photoSlot.src);
    if (!rawImage) return;

    const sourceEl = getFilteredSource(rawImage, photoSlot);
    const srcW =
      sourceEl instanceof HTMLImageElement
        ? sourceEl.naturalWidth || sourceEl.width
        : sourceEl.width;
    const srcH =
      sourceEl instanceof HTMLImageElement
        ? sourceEl.naturalHeight || sourceEl.height
        : sourceEl.height;

    const crop = computeSlotCrop(
      srcW,
      srcH,
      slot,
      photoSlot.crop.zoom,
      photoSlot.crop.offsetX,
      photoSlot.crop.offsetY,
    );

    const radius =
      doc.settings.frame.borderRadius || slot.borderRadius || 0;

    const photoObj = new FabricImage(sourceEl, {
      originX: "left",
      originY: "top",
      left: slot.x,
      top: slot.y,
      cropX: crop.cropX,
      cropY: crop.cropY,
      width: crop.width,
      height: crop.height,
      scaleX: crop.scale,
      scaleY: crop.scale,
      flipX: photoSlot.transform.flipX,
      flipY: photoSlot.transform.flipY,
      clipPath:
        radius > 0
          ? new Rect({
              originX: "left",
              originY: "top",
              left: slot.x,
              top: slot.y,
              width: slot.width,
              height: slot.height,
              rx: radius,
              ry: radius,
              absolutePositioned: true,
            })
          : undefined,
      selectable: false,
      evented: false,
    }) as StudioFabricObject;
    photoObj.studioRole = "photo";
    canvas.add(photoObj);

    if (doc.settings.frame.frameId !== "none" || doc.settings.frame.thickness > 0) {
      if (doc.settings.frame.frameId !== "none") {
        const strokeColor =
          doc.settings.frame.frameId === "gold"
            ? "#b8860b"
            : doc.settings.frame.color || "#20231f";
        const borderObj = new Rect({
          originX: "left",
          originY: "top",
          left: slot.x,
          top: slot.y,
          width: slot.width,
          height: slot.height,
          rx: radius,
          ry: radius,
          fill: "transparent",
          stroke: strokeColor,
          strokeWidth: doc.settings.frame.thickness || 3,
          selectable: false,
          evented: false,
        }) as StudioFabricObject;
        borderObj.studioRole = "photo-border";
        canvas.add(borderObj);
      }
    }
  });

  // Configurable & removable branding / date footer
  const brandingText = formatBrandingText(doc.settings.branding);
  if (doc.settings.branding.enabled && brandingText) {
    const caption = new FabricText(brandingText, {
      left: geometry.width / 2,
      top: geometry.height - geometry.margin - geometry.footerHeight / 2,
      originX: "center",
      originY: "center",
      fontSize: Math.round(geometry.width * 0.04),
      fontFamily: doc.settings.branding.fontFamily || "Georgia",
      fill: doc.settings.branding.color || "#20231f",
      backgroundColor: doc.settings.branding.backgroundColor || "",
      selectable: false,
      evented: false,
    }) as StudioFabricObject;
    caption.studioRole = "branding";
    canvas.add(caption);
  }

  // Layers
  for (const layer of doc.layers) {
    const built = buildLayerObjectSync(
      layer,
      loadedAssets,
      geometry.width,
      geometry.height,
      interactive,
    );
    if (built) canvas.add(built);
  }

  canvasBaseSignatures.set(canvas, nextBaseSig);
  canvas.renderAll();
}

export async function exportStudioDocumentBlob(
  doc: StudioDocument,
  options?: {
    format?: "png" | "jpeg" | "webp";
    quality?: number;
    multiplier?: number;
    signal?: AbortSignal;
    customTemplates?: StudioTemplate[];
  },
): Promise<{ blob: Blob; width: number; height: number }> {
  const format = options?.format ?? "png";
  const quality = options?.quality ?? 0.94;
  const { width, height } = doc.dimensions;
  const maximum = Math.min(2, 4096 / Math.max(width, height), Math.sqrt(12_000_000 / (width * height)));
  const multiplier = Math.min(maximum, Math.max(0.25, options?.multiplier ?? 1));

  const element = document.createElement("canvas");
  const canvas = new StaticCanvas(element, { enableRetinaScaling: false });
  try {
    await renderStudioDocument(canvas, doc, {
      signal: options?.signal,
      interactive: false,
      customTemplates: options?.customTemplates,
    });
    if (options?.signal?.aborted) {
      throw new DOMException("Cancelled", "AbortError");
    }
    const targetW = Math.round(canvas.getWidth() * multiplier);
    const targetH = Math.round(canvas.getHeight() * multiplier);
    const renderedCanvas = canvas.toCanvasElement(multiplier);
    const mime =
      format === "jpeg"
        ? "image/jpeg"
        : format === "webp"
          ? "image/webp"
          : "image/png";

    const blob = await new Promise<Blob | null>((resolve) =>
      renderedCanvas.toBlob(resolve, mime, quality),
    );
    if (!blob || blob.type !== mime) throw new Error("Requested export format is unavailable");
    return { blob, width: targetW, height: targetH };
  } finally {
    await canvas.dispose();
  }
}
