import {
  STUDIO_DOCUMENT_SCHEMA_VERSION,
  type PhotoSlot,
  type StudioDocument,
  type StudioLayer,
  type StudioTemplate,
  type TemplateGeometry,
} from "@/types/studio";
import { DEFAULT_MANUAL_ADJUSTMENTS } from "@/lib/schemas";
import type { StudioLocale } from "@/lib/translations/locale";
import { getStudioTemplate } from "./templates";
import type { Composition, StickerPlacement } from "@/lib/composition";

/**
 * Resolves effective template geometry with user-configured marginScale and gapScale.
 */
export function resolveTemplateGeometry(
  template: StudioTemplate,
  marginScale = 1,
  gapScale = 1,
): TemplateGeometry {
  const base = template.geometry;
  if (Math.abs(marginScale - 1) < 0.01 && Math.abs(gapScale - 1) < 0.01) {
    return base;
  }
  const margin = Math.max(0, Math.round(base.margin * marginScale));
  const gap = Math.max(0, Math.round(base.gap * gapScale));
  const slotWidth = Math.max(
    40,
    (base.width - margin * 2 - gap * (base.columns - 1)) / base.columns,
  );
  const slotHeight = Math.max(
    40,
    (base.height -
      margin * 2 -
      base.headerHeight -
      base.footerHeight -
      gap * (base.rows - 1)) /
      base.rows,
  );
  const slots = base.slots.map((slot, i) => ({
    ...slot,
    x: margin + (i % base.columns) * (slotWidth + gap),
    y:
      margin +
      base.headerHeight +
      Math.floor(i / base.columns) * (slotHeight + gap),
    width: slotWidth,
    height: slotHeight,
  }));
  return {
    ...base,
    margin,
    gap,
    slots,
  };
}

export function createStudioDocument(params: {
  template: StudioTemplate;
  photos: Array<{ src: string; assetId?: string }>;
  sampleMode?: boolean;
  name?: string;
  locale?: StudioLocale;
}): StudioDocument {
  const now = Date.now();
  const { template } = params;
  const theme = template.defaultTheme;

  const photoSlots: PhotoSlot[] = params.photos.map((photo, index) => ({
    id: `photo-slot-${index}`,
    slotId: template.geometry.slots[index]?.id ?? `slot-${index}`,
    assetId: photo.assetId ?? `session-photo-${index}`,
    src: photo.src,
    transform: {
      x: 0,
      y: 0,
      scale: 1,
      rotation: 0,
      flipX: false,
      flipY: false,
    },
    crop: {
      zoom: 1,
      offsetX: 0,
      offsetY: 0,
    },
    filters: {
      presetId: theme.defaultFilterId ?? "original",
      adjustments: { ...DEFAULT_MANUAL_ADJUSTMENTS },
    },
  }));

  return {
    schemaVersion: STUDIO_DOCUMENT_SCHEMA_VERSION,
    id: crypto.randomUUID(),
    name: params.name ?? `${template.name} Session`,
    templateId: template.id,
    dimensions: {
      width: template.geometry.width,
      height: template.geometry.height,
      printWidth: template.printConfiguration?.width,
      printHeight: template.printConfiguration?.height,
      printUnit: template.printConfiguration?.unit,
      targetPpi: template.printConfiguration?.targetPpi ?? 300,
    },
    photos: photoSlots,
    layers: [],
    background: {
      mode: "preset",
      presetId: theme.backgroundId || "white",
      color: theme.backgroundId === "charcoal" ? "#20231f" : "#ffffff",
    },
    settings: {
      frame: {
        frameId: theme.frameId || "none",
        thickness: theme.frameThickness ?? 3,
        borderRadius: theme.borderRadius ?? 0,
        color: theme.frameColor ?? "#20231f",
        marginScale: 1,
        gapScale: 1,
      },
      branding: {
        enabled: true,
        text: theme.captionText ?? "Photo Booth",
        showDate: false,
        dateFormat: "short",
        dateLocale: params.locale,
        dateTimeZone: new Intl.DateTimeFormat().resolvedOptions().timeZone,
        fontFamily: theme.captionFont ?? "Georgia",
        color: theme.captionColor ?? "#20231f",
        backgroundColor:
          theme.backgroundId === "charcoal" ? "transparent" : "#fffef9",
      },
      snapToGrid: false,
      gridSize: 16,
      showGuides: true,
    },
    sampleMode: Boolean(params.sampleMode),
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Adapter from legacy Composition to StudioDocument for backwards-compatible callers/tests.
 */
export function studioDocumentFromLegacyComposition(
  comp: Composition,
): StudioDocument {
  const template = getStudioTemplate(comp.template.id);
  const doc = createStudioDocument({
    template,
    photos: comp.photos.map((src, i) => ({ src, assetId: `legacy-${i}` })),
  });
  doc.background = {
    mode: "preset",
    presetId: comp.backgroundId,
    color: "#ffffff",
  };
  doc.settings.frame.frameId = comp.frameId;
  doc.layers = comp.stickers.map((s) => ({
    id: s.id,
    type: "sticker",
    name: s.name,
    visible: true,
    locked: false,
    opacity: 1,
    stickerId: s.stickerId,
    src: s.src,
    x: s.x,
    y: s.y,
    size: s.size,
    rotation: s.rotation,
  }));
  return doc;
}

export function legacyStickersFromDocument(
  doc: StudioDocument,
): StickerPlacement[] {
  return doc.layers
    .filter((l): l is Extract<StudioLayer, { type: "sticker" }> => l.type === "sticker")
    .map((l) => ({
      id: l.id,
      stickerId: l.stickerId,
      src: l.src,
      name: l.name,
      x: l.x,
      y: l.y,
      size: l.size,
      rotation: l.rotation,
    }));
}
