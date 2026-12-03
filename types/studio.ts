import type { StudioLocale } from "@/lib/translations/locale";

/**
 * Canonical, framework-independent, versioned Photobooth Studio document model.
 * Fabric.js is treated strictly as a rendering/interaction engine for this state.
 */

export const STUDIO_DOCUMENT_SCHEMA_VERSION = 1;

export type TemplateCategory =
  | "classic"
  | "korean"
  | "polaroid"
  | "grid"
  | "social"
  | "editorial"
  | "events"
  | "utility"
  | "custom";

export type PrintUnit = "in" | "mm";

export interface PrintConfiguration {
  width: number;
  height: number;
  unit: PrintUnit;
  targetPpi: number;
  bleedMm?: number;
  safeMarginMm?: number;
  disclaimer?: string;
}

export interface SlotGeometry {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  borderRadius?: number;
  rotation?: number;
}

export interface TemplateGeometry {
  width: number;
  height: number;
  margin: number;
  gap: number;
  headerHeight: number;
  footerHeight: number;
  columns: number;
  rows: number;
  slots: SlotGeometry[];
}

export interface TemplateTheme {
  backgroundId: string;
  frameId: string;
  borderRadius?: number;
  frameThickness?: number;
  frameColor?: string;
  defaultFilterId?: FilterPresetId;
  captionText?: string;
  captionColor?: string;
  captionFont?: string;
}

export interface StudioTemplate {
  id: string;
  version: number;
  name: string;
  description: string;
  category: TemplateCategory;
  sizeLabel: string;
  aspectRatio: number;
  orientation: "portrait" | "landscape" | "square";
  photoCount: number;
  layoutType: "vertical" | "horizontal" | "grid" | "single" | "collage";
  geometry: TemplateGeometry;
  defaultTheme: TemplateTheme;
  tags: string[];
  featured?: boolean;
  isCustom?: boolean;
  printConfiguration?: PrintConfiguration;
}

export type FilterPresetId =
  | "original"
  | "bw"
  | "sepia"
  | "warm"
  | "cool"
  | "soft"
  | "high-contrast"
  | "vintage-film"
  | "disposable"
  | "retro-90s"
  | "faded-film"
  | "matte-film"
  | "film-noir"
  | "expired-film"
  | "instant-camera"
  | "grainy-film"
  | "cinematic"
  | "pastel"
  | "korean-soft"
  | "natural-portrait"
  | "golden-hour"
  | "moody"
  | "dreamy-glow";

export interface ManualAdjustments {
  brightness: number; // -100 to 100
  contrast: number; // -100 to 100
  saturation: number; // -100 to 100
  exposure: number; // -100 to 100
  temperature: number; // -100 to 100
  tint: number; // -100 to 100
  highlights: number; // -100 to 100
  shadows: number; // -100 to 100
  vibrance: number; // -100 to 100
  gamma: number; // 0.5 to 2.0 (1.0 neutral)
  fade: number; // 0 to 100
  grain: number; // 0 to 100
  vignette: number; // 0 to 100
  sharpness: number; // 0 to 100
  blur: number; // 0 to 20
}

export interface PhotoFilterConfig {
  presetId: FilterPresetId;
  adjustments: ManualAdjustments;
}

export interface CropConfig {
  zoom: number; // >= 1
  offsetX: number; // normalized -1 to 1
  offsetY: number; // normalized -1 to 1
}

export interface PhotoSegmentationConfig {
  enabled: boolean;
  mode: "transparent" | "blur" | "solid" | "gradient" | "image";
  color?: string;
  secondaryColor?: string;
  blurAmount?: number;
  feather?: number;
  originalSrc?: string;
  maskAssetId?: string;
  backgroundSrc?: string;
  modelVersion?: string;
}

export interface PhotoSlot {
  id: string;
  slotId: string;
  assetId: string;
  /** Ephemeral object URL or data URL for active session rendering */
  src: string;
  transform: {
    x: number;
    y: number;
    scale: number;
    rotation: number;
    flipX: boolean;
    flipY: boolean;
  };
  crop: CropConfig;
  filters: PhotoFilterConfig;
  segmentation?: PhotoSegmentationConfig;
}

export interface BaseLayer {
  id: string;
  name: string;
  visible: boolean;
  locked: boolean;
  opacity: number; // 0 to 1
  x: number;
  y: number;
  rotation: number;
}

export interface StickerLayer extends BaseLayer {
  type: "sticker";
  stickerId: string;
  src: string;
  size: number;
  flipX?: boolean;
}

export type FontCategory =
  | "editorial-serif"
  | "vintage-typewriter"
  | "handwritten"
  | "minimal-sans"
  | "modern-display"
  | "korean";

export interface TextLayer extends BaseLayer {
  type: "text";
  text: string;
  fontFamily: string;
  fontCategory: FontCategory;
  fontSize: number;
  fontWeight: "normal" | "bold";
  fontStyle: "normal" | "italic";
  underline: boolean;
  letterSpacing: number;
  lineHeight: number;
  textAlign: "left" | "center" | "right";
  color: string;
  backgroundColor?: string;
  strokeColor?: string;
  strokeWidth?: number;
  shadowColor?: string;
  shadowBlur?: number;
}

export interface DrawingStroke {
  tool: "pen" | "pencil" | "marker" | "highlighter" | "eraser";
  color: string;
  width: number;
  opacity: number;
  points: Array<{ x: number; y: number }>;
}

export interface DrawingLayer extends BaseLayer {
  type: "drawing";
  strokes: DrawingStroke[];
}

export interface ImageLayer extends BaseLayer {
  type: "image";
  assetId: string;
  src: string;
  width: number;
  height: number;
  scale: number;
  flipX?: boolean;
}

export interface ShapeLayer extends BaseLayer {
  type: "shape";
  shape: "rect" | "circle" | "line";
  width: number;
  height: number;
  fill: string;
  stroke: string;
  strokeWidth: number;
  borderRadius?: number;
}

export interface FrameLayer extends BaseLayer {
  type: "frame";
  frameId: string;
}

export type StudioLayer =
  | StickerLayer
  | TextLayer
  | DrawingLayer
  | ImageLayer
  | ShapeLayer
  | FrameLayer;

export type BackgroundMode =
  | "preset"
  | "solid"
  | "gradient"
  | "pattern"
  | "texture"
  | "image"
  | "blurred-photo"
  | "transparent";

export interface BackgroundConfig {
  mode: BackgroundMode;
  presetId: string;
  color: string;
  gradientType?: "linear" | "radial";
  gradientAngle?: number;
  gradientStops?: Array<{ color: string; offset: number }>;
  patternId?: "polka-dots" | "stripes" | "grid" | "film-grain" | "paper";
  imageSrc?: string;
  imageAssetId?: string;
  blurAmount?: number;
}

export interface FrameStyleConfig {
  frameId: string;
  thickness: number;
  borderRadius: number;
  color: string;
  marginScale: number; // 0.5 to 1.8
  gapScale: number; // 0.5 to 1.8
}

export interface BrandingConfig {
  enabled: boolean;
  text: string;
  showDate: boolean;
  dateFormat: "iso" | "short" | "long" | "dot";
  dateLocale?: StudioLocale;
  dateTimeZone?: string;
  customDate?: string;
  fontFamily: string;
  color: string;
  backgroundColor: string;
}

export interface CompositionSettings {
  frame: FrameStyleConfig;
  branding: BrandingConfig;
  snapToGrid: boolean;
  gridSize: number;
  showGuides: boolean;
}

export interface StudioDocument {
  schemaVersion: number;
  id: string;
  name: string;
  templateId: string;
  dimensions: {
    width: number;
    height: number;
    printWidth?: number;
    printHeight?: number;
    printUnit?: PrintUnit;
    targetPpi?: number;
  };
  photos: PhotoSlot[];
  layers: StudioLayer[];
  background: BackgroundConfig;
  settings: CompositionSettings;
  sampleMode: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface EventProfile {
  id: string;
  name: string;
  eventTitle: string;
  hostNames: string;
  eventDate: string;
  customFooter: string;
  logoDataUrl?: string;
  defaultTemplateId: string;
  defaultBackgroundId: string;
  defaultFrameId: string;
  defaultFilterId: FilterPresetId;
  countdownSeconds: number;
  autoIntervalSeconds: number;
  exportFormat: "png" | "jpeg" | "webp";
  autoResetSeconds: number;
  saveToGallery: boolean;
}

export interface KioskConfig {
  enabled: boolean;
  eventProfileId?: string;
  idleTimeoutSeconds: number;
  requirePinExit: boolean;
  exitPin: string;
  allowRetake: boolean;
  allowPrint: boolean;
  isolateGallery: boolean;
}

export interface ProjectArchiveManifest {
  format: "photobooth-project-archive";
  version: number;
  documentId: string;
  documentName: string;
  exportedAt: number;
  assetFiles: Array<{
    assetId: string;
    path: string;
    mimeType: string;
    byteLength: number;
    originalPath?: string;
    originalName?: string;
    originalMimeType?: string;
  }>;
}
