import { z } from "zod";
import { locales } from "@/lib/translations/locale";
import {
  STUDIO_DOCUMENT_SCHEMA_VERSION,
  type EventProfile,
  type ManualAdjustments,
  type ProjectArchiveManifest,
  type StudioDocument,
  type StudioTemplate,
} from "@/types/studio";

export const DEFAULT_MANUAL_ADJUSTMENTS: ManualAdjustments = {
  brightness: 0,
  contrast: 0,
  saturation: 0,
  exposure: 0,
  temperature: 0,
  tint: 0,
  highlights: 0,
  shadows: 0,
  vibrance: 0,
  gamma: 1,
  fade: 0,
  grain: 0,
  vignette: 0,
  sharpness: 0,
  blur: 0,
};

const manualAdjustmentsSchema = z.object({
  brightness: z.number().min(-100).max(100).default(0),
  contrast: z.number().min(-100).max(100).default(0),
  saturation: z.number().min(-100).max(100).default(0),
  exposure: z.number().min(-100).max(100).default(0),
  temperature: z.number().min(-100).max(100).default(0),
  tint: z.number().min(-100).max(100).default(0),
  highlights: z.number().min(-100).max(100).default(0),
  shadows: z.number().min(-100).max(100).default(0),
  vibrance: z.number().min(-100).max(100).default(0),
  gamma: z.number().min(0.5).max(2).default(1),
  fade: z.number().min(0).max(100).default(0),
  grain: z.number().min(0).max(100).default(0),
  vignette: z.number().min(0).max(100).default(0),
  sharpness: z.number().min(0).max(100).default(0),
  blur: z.number().min(0).max(20).default(0),
});

const filterPresetSchema = z.enum([
  "original",
  "bw",
  "sepia",
  "warm",
  "cool",
  "soft",
  "high-contrast",
  "vintage-film",
  "disposable",
  "retro-90s",
  "faded-film",
  "matte-film",
  "film-noir",
  "expired-film",
  "instant-camera",
  "grainy-film",
  "cinematic",
  "pastel",
  "korean-soft",
  "natural-portrait",
  "golden-hour",
  "moody",
  "dreamy-glow",
]);

const photoSlotSchema = z.object({
  id: z.string().min(1),
  slotId: z.string().min(1),
  assetId: z.string(),
  src: z.string(),
  transform: z.object({
    x: z.number().finite(),
    y: z.number().finite(),
    scale: z.number().finite().positive(),
    rotation: z.number().finite(),
    flipX: z.boolean(),
    flipY: z.boolean(),
  }),
  crop: z.object({
    zoom: z.number().min(1).max(5).default(1),
    offsetX: z.number().min(-1).max(1).default(0),
    offsetY: z.number().min(-1).max(1).default(0),
  }),
  filters: z.object({
    presetId: filterPresetSchema.default("original"),
    adjustments: manualAdjustmentsSchema.default(DEFAULT_MANUAL_ADJUSTMENTS),
  }),
  segmentation: z
    .object({
      enabled: z.boolean(),
      mode: z.enum(["transparent", "blur", "solid", "gradient", "image"]),
      color: z.string().optional(),
      secondaryColor: z.string().optional(),
      blurAmount: z.number().min(0).max(40).optional(),
      feather: z.number().min(0).max(20).optional(),
      originalSrc: z.string().optional(),
      maskAssetId: z.string().optional(),
      backgroundSrc: z.string().optional(),
      modelVersion: z.string().optional(),
    })
    .optional(),
});

const baseLayerFields = {
  id: z.string().min(1),
  name: z.string().min(1),
  visible: z.boolean().default(true),
  locked: z.boolean().default(false),
  opacity: z.number().min(0).max(1).default(1),
  x: z.number().finite(),
  y: z.number().finite(),
  rotation: z.number().finite().default(0),
};

const studioLayerSchema = z.discriminatedUnion("type", [
  z.object({
    ...baseLayerFields,
    type: z.literal("sticker"),
    stickerId: z.string().min(1),
    src: z.string().min(1),
    size: z.number().finite().positive(),
    flipX: z.boolean().optional(),
  }),
  z.object({
    ...baseLayerFields,
    type: z.literal("text"),
    text: z.string().max(500),
    fontFamily: z.string().min(1),
    fontCategory: z.enum([
      "editorial-serif",
      "vintage-typewriter",
      "handwritten",
      "minimal-sans",
      "modern-display",
      "korean",
    ]),
    fontSize: z.number().min(8).max(400),
    fontWeight: z.enum(["normal", "bold"]),
    fontStyle: z.enum(["normal", "italic"]),
    underline: z.boolean(),
    letterSpacing: z.number().min(-20).max(200),
    lineHeight: z.number().min(0.6).max(3),
    textAlign: z.enum(["left", "center", "right"]),
    color: z.string().min(1),
    backgroundColor: z.string().optional(),
    strokeColor: z.string().optional(),
    strokeWidth: z.number().min(0).max(20).optional(),
    shadowColor: z.string().optional(),
    shadowBlur: z.number().min(0).max(40).optional(),
  }),
  z.object({
    ...baseLayerFields,
    type: z.literal("drawing"),
    strokes: z.array(
      z.object({
        tool: z.enum(["pen", "pencil", "marker", "highlighter", "eraser"]),
        color: z.string().min(1),
        width: z.number().min(1).max(120),
        opacity: z.number().min(0.05).max(1),
        points: z.array(z.object({ x: z.number().finite(), y: z.number().finite() })),
      }),
    ),
  }),
  z.object({
    ...baseLayerFields,
    type: z.literal("image"),
    assetId: z.string().min(1),
    src: z.string(),
    width: z.number().positive(),
    height: z.number().positive(),
    scale: z.number().positive(),
    flipX: z.boolean().optional(),
  }),
  z.object({
    ...baseLayerFields,
    type: z.literal("shape"),
    shape: z.enum(["rect", "circle", "line"]),
    width: z.number().positive(),
    height: z.number().positive(),
    fill: z.string(),
    stroke: z.string(),
    strokeWidth: z.number().min(0).max(50),
    borderRadius: z.number().min(0).optional(),
  }),
  z.object({
    ...baseLayerFields,
    type: z.literal("frame"),
    frameId: z.string().min(1),
  }),
]);

export const studioDocumentSchema = z.object({
  schemaVersion: z.number().int().min(1),
  id: z.string().min(1),
  name: z.string().min(1).max(160),
  templateId: z.string().min(1),
  dimensions: z.object({
    width: z.number().int().min(100).max(6000),
    height: z.number().int().min(100).max(6000),
    printWidth: z.number().positive().optional(),
    printHeight: z.number().positive().optional(),
    printUnit: z.enum(["in", "mm"]).optional(),
    targetPpi: z.number().min(72).max(1200).optional(),
  }),
  photos: z.array(photoSlotSchema).max(24),
  layers: z.array(studioLayerSchema).max(200),
  background: z.object({
    mode: z.enum([
      "preset",
      "solid",
      "gradient",
      "pattern",
      "texture",
      "image",
      "blurred-photo",
      "transparent",
    ]),
    presetId: z.string().min(1),
    color: z.string().min(1),
    gradientType: z.enum(["linear", "radial"]).optional(),
    gradientAngle: z.number().finite().optional(),
    gradientStops: z
      .array(z.object({ color: z.string(), offset: z.number().min(0).max(1) }))
      .optional(),
    patternId: z
      .enum(["polka-dots", "stripes", "grid", "film-grain", "paper"])
      .optional(),
    imageSrc: z.string().optional(),
    imageAssetId: z.string().optional(),
    blurAmount: z.number().min(0).max(60).optional(),
  }),
  settings: z.object({
    frame: z.object({
      frameId: z.string().min(1),
      thickness: z.number().min(0).max(40),
      borderRadius: z.number().min(0).max(120),
      color: z.string().min(1),
      marginScale: z.number().min(0.4).max(2.5),
      gapScale: z.number().min(0).max(2.5),
    }),
    branding: z.object({
      enabled: z.boolean(),
      text: z.string().max(120),
      showDate: z.boolean(),
      dateFormat: z.enum(["iso", "short", "long", "dot"]),
      dateLocale: z.enum(locales).optional(),
      dateTimeZone: z.string().max(64).optional(),
      customDate: z.string().max(60).optional(),
      fontFamily: z.string().min(1),
      color: z.string().min(1),
      backgroundColor: z.string(),
    }),
    snapToGrid: z.boolean(),
    gridSize: z.number().min(4).max(100),
    showGuides: z.boolean(),
  }),
  sampleMode: z.boolean(),
  createdAt: z.number().finite(),
  updatedAt: z.number().finite(),
});

export const studioTemplateSchema = z.object({
  id: z.string().min(1).max(80),
  version: z.number().int().min(1),
  name: z.string().min(1).max(80),
  description: z.string().max(240),
  category: z.enum([
    "classic",
    "korean",
    "polaroid",
    "grid",
    "social",
    "editorial",
    "events",
    "utility",
    "custom",
  ]),
  sizeLabel: z.string().min(1).max(40),
  aspectRatio: z.number().positive(),
  orientation: z.enum(["portrait", "landscape", "square"]),
  photoCount: z.number().int().min(1).max(16),
  layoutType: z.enum(["vertical", "horizontal", "grid", "single", "collage"]),
  geometry: z.object({
    width: z.number().int().min(200).max(4800),
    height: z.number().int().min(200).max(4800),
    margin: z.number().min(0).max(600),
    gap: z.number().min(0).max(300),
    headerHeight: z.number().min(0).max(600),
    footerHeight: z.number().min(0).max(600),
    columns: z.number().int().min(1).max(6),
    rows: z.number().int().min(1).max(8),
    slots: z
      .array(
        z.object({
          id: z.string().min(1),
          x: z.number().min(0),
          y: z.number().min(0),
          width: z.number().positive(),
          height: z.number().positive(),
          borderRadius: z.number().min(0).optional(),
          rotation: z.number().optional(),
        }),
      )
      .min(1)
      .max(16),
  }),
  defaultTheme: z.object({
    backgroundId: z.string().min(1),
    frameId: z.string().min(1),
    borderRadius: z.number().min(0).optional(),
    frameThickness: z.number().min(0).optional(),
    frameColor: z.string().optional(),
    defaultFilterId: filterPresetSchema.optional(),
    captionText: z.string().max(120).optional(),
    captionColor: z.string().optional(),
    captionFont: z.string().optional(),
  }),
  tags: z.array(z.string()).max(20),
  featured: z.boolean().optional(),
  isCustom: z.boolean().optional(),
  printConfiguration: z
    .object({
      width: z.number().positive(),
      height: z.number().positive(),
      unit: z.enum(["in", "mm"]),
      targetPpi: z.number().min(72).max(1200),
      bleedMm: z.number().min(0).max(20).optional(),
      safeMarginMm: z.number().min(0).max(30).optional(),
      disclaimer: z.string().optional(),
    })
    .optional(),
});

export const eventProfileSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(80),
  eventTitle: z.string().max(100),
  hostNames: z.string().max(120),
  eventDate: z.string().max(40),
  customFooter: z.string().max(120),
  logoDataUrl: z.string().max(500_000).optional(),
  defaultTemplateId: z.string().min(1),
  defaultBackgroundId: z.string().min(1),
  defaultFrameId: z.string().min(1),
  defaultFilterId: filterPresetSchema,
  countdownSeconds: z.number().int().min(0).max(30),
  autoIntervalSeconds: z.number().int().min(1).max(30),
  exportFormat: z.enum(["png", "jpeg", "webp"]),
  autoResetSeconds: z.number().int().min(5).max(300),
  saveToGallery: z.boolean(),
});

export const projectArchiveManifestSchema = z.object({
  format: z.literal("photobooth-project-archive"),
  version: z.number().int().min(1).max(1),
  documentId: z.string().min(1),
  documentName: z.string().min(1),
  exportedAt: z.number().finite(),
  assetFiles: z.array(
    z.object({
      assetId: z.string().min(1),
      path: z.string().min(1),
      mimeType: z.string().min(1),
      byteLength: z.number().int().nonnegative(),
      originalPath: z.string().optional(),
      originalName: z.string().max(255).optional(),
      originalMimeType: z.string().max(60).optional(),
    }),
  ),
});

/**
 * Migrates any legacy v0 (pre-versioned Composition) or v1 document into the current StudioDocument.
 */
export function migrateStudioDocument(raw: unknown): StudioDocument {
  if (!raw || typeof raw !== "object") {
    throw new Error("Invalid studio document payload");
  }
  const obj = raw as Record<string, unknown>;
  if (typeof obj.schemaVersion === "number") {
    if (obj.schemaVersion > STUDIO_DOCUMENT_SCHEMA_VERSION) {
      throw new Error(
        `Unsupported document schema version ${obj.schemaVersion}`,
      );
    }
    return studioDocumentSchema.parse(obj);
  }
  // Legacy Composition v0 fallback migration
  const templateObj = (obj.template ?? {}) as Record<string, unknown>;
  const templateId =
    typeof templateObj.id === "string" ? templateObj.id : "4x1";
  const photosRaw = Array.isArray(obj.photos) ? obj.photos : [];
  const stickersRaw = Array.isArray(obj.stickers) ? obj.stickers : [];
  const now = Date.now();
  const migrated: StudioDocument = {
    schemaVersion: STUDIO_DOCUMENT_SCHEMA_VERSION,
    id: crypto.randomUUID(),
    name: "Migrated Photo Strip",
    templateId,
    dimensions: {
      width: templateObj.layout === "vertical" ? 600 : 1200,
      height:
        typeof templateObj.aspectRatio === "number" &&
        templateObj.aspectRatio > 0
          ? Math.round(
              (templateObj.layout === "vertical" ? 600 : 1200) /
                templateObj.aspectRatio,
            )
          : 1800,
      targetPpi: 300,
    },
    photos: photosRaw
      .filter((p): p is string => typeof p === "string")
      .map((src, index) => ({
        id: `slot-${index}`,
        slotId: `slot-${index}`,
        assetId: `legacy-${index}`,
        src,
        transform: {
          x: 0,
          y: 0,
          scale: 1,
          rotation: 0,
          flipX: false,
          flipY: false,
        },
        crop: { zoom: 1, offsetX: 0, offsetY: 0 },
        filters: {
          presetId: "original",
          adjustments: { ...DEFAULT_MANUAL_ADJUSTMENTS },
        },
      })),
    layers: stickersRaw
      .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === "object"))
      .map((s, index) => ({
        id: typeof s.id === "string" ? s.id : `sticker-${index}`,
        type: "sticker" as const,
        name: typeof s.name === "string" ? s.name : "Sticker",
        visible: true,
        locked: false,
        opacity: 1,
        stickerId: typeof s.stickerId === "string" ? s.stickerId : "heart",
        src: typeof s.src === "string" ? s.src : "",
        x: typeof s.x === "number" ? s.x : 300,
        y: typeof s.y === "number" ? s.y : 300,
        size: typeof s.size === "number" ? s.size : 120,
        rotation: typeof s.rotation === "number" ? s.rotation : 0,
      })),
    background: {
      mode: "preset",
      presetId:
        typeof obj.backgroundId === "string" ? obj.backgroundId : "white",
      color: "#ffffff",
    },
    settings: {
      frame: {
        frameId: typeof obj.frameId === "string" ? obj.frameId : "none",
        thickness: 3,
        borderRadius: 0,
        color: "#20231f",
        marginScale: 1,
        gapScale: 1,
      },
      branding: {
        enabled: true,
        text: "Photo Booth",
        showDate: false,
        dateFormat: "short",
        fontFamily: "Georgia",
        color: "#20231f",
        backgroundColor: "#fffef9",
      },
      snapToGrid: false,
      gridSize: 16,
      showGuides: true,
    },
    sampleMode: false,
    createdAt: now,
    updatedAt: now,
  };
  return studioDocumentSchema.parse(migrated);
}

export function parseCustomTemplate(raw: unknown): StudioTemplate {
  return studioTemplateSchema.parse(raw);
}

export function parseEventProfile(raw: unknown): EventProfile {
  return eventProfileSchema.parse(raw);
}

export function parseArchiveManifest(raw: unknown): ProjectArchiveManifest {
  return projectArchiveManifestSchema.parse(raw);
}
