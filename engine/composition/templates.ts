import type {
  PrintConfiguration,
  SlotGeometry,
  StudioTemplate,
  TemplateCategory,
  TemplateGeometry,
  TemplateTheme,
} from "@/types/studio";

export interface GridTemplateSpec {
  id: string;
  name: string;
  description: string;
  category: TemplateCategory;
  sizeLabel: string;
  width: number;
  height: number;
  columns: number;
  rows: number;
  photoCount: number;
  marginRatio?: number;
  gapRatio?: number;
  headerRatio?: number;
  footerRatio?: number;
  layoutType: StudioTemplate["layoutType"];
  defaultTheme?: Partial<TemplateTheme>;
  tags?: string[];
  featured?: boolean;
  printConfiguration?: PrintConfiguration;
  borderRadius?: number;
}

export function buildGridGeometry(spec: {
  width: number;
  height: number;
  columns: number;
  rows: number;
  photoCount: number;
  marginRatio?: number;
  gapRatio?: number;
  headerRatio?: number;
  footerRatio?: number;
  borderRadius?: number;
}): TemplateGeometry {
  const margin = Math.round(spec.width * (spec.marginRatio ?? 0.045));
  const gap = Math.round(spec.width * (spec.gapRatio ?? 0.025));
  const headerHeight = Math.round(spec.width * (spec.headerRatio ?? 0));
  const footerHeight = Math.round(spec.width * (spec.footerRatio ?? 0.12));
  const slotWidth =
    (spec.width - margin * 2 - gap * (spec.columns - 1)) / spec.columns;
  const slotHeight =
    (spec.height -
      margin * 2 -
      headerHeight -
      footerHeight -
      gap * (spec.rows - 1)) /
    spec.rows;

  const slots: SlotGeometry[] = Array.from(
    { length: spec.photoCount },
    (_, i) => ({
      id: `slot-${i}`,
      x: margin + (i % spec.columns) * (slotWidth + gap),
      y: margin + headerHeight + Math.floor(i / spec.columns) * (slotHeight + gap),
      width: slotWidth,
      height: slotHeight,
      borderRadius: spec.borderRadius ?? 0,
    }),
  );

  return {
    width: spec.width,
    height: spec.height,
    margin,
    gap,
    headerHeight,
    footerHeight,
    columns: spec.columns,
    rows: spec.rows,
    slots,
  };
}

function makeTemplate(spec: GridTemplateSpec): StudioTemplate {
  const geometry = buildGridGeometry(spec);
  const aspectRatio = spec.width / spec.height;
  const orientation =
    Math.abs(aspectRatio - 1) < 0.02
      ? "square"
      : aspectRatio > 1
        ? "landscape"
        : "portrait";

  return {
    id: spec.id,
    version: 1,
    name: spec.name,
    description: spec.description,
    category: spec.category,
    sizeLabel: spec.sizeLabel,
    aspectRatio,
    orientation,
    photoCount: spec.photoCount,
    layoutType: spec.layoutType,
    geometry,
    defaultTheme: {
      backgroundId: "white",
      frameId: "none",
      borderRadius: spec.borderRadius ?? 0,
      frameThickness: 3,
      frameColor: "#20231f",
      defaultFilterId: "original",
      captionText: "Photo Booth",
      captionColor: "#20231f",
      captionFont: "Georgia",
      ...spec.defaultTheme,
    },
    tags: spec.tags ?? [spec.category],
    featured: spec.featured,
    printConfiguration: spec.printConfiguration,
  };
}

export const CORE_LEGACY_TEMPLATES: StudioTemplate[] = [
  makeTemplate({
    id: "4x1",
    name: "Classic Strip",
    description: "Traditional 2 × 6 inch four-frame vertical photo strip.",
    category: "classic",
    sizeLabel: '2" × 6"',
    width: 600,
    height: 1800,
    columns: 1,
    rows: 4,
    photoCount: 4,
    layoutType: "vertical",
    featured: true,
    tags: ["classic", "strip", "4-cut", "2x6"],
    printConfiguration: { width: 2, height: 6, unit: "in", targetPpi: 300 },
  }),
  makeTemplate({
    id: "3x1",
    name: "Triple Strip",
    description: "Compact 2 × 4.5 inch three-frame vertical strip.",
    category: "classic",
    sizeLabel: '2" × 4.5"',
    width: 600,
    height: 1350,
    columns: 1,
    rows: 3,
    photoCount: 3,
    layoutType: "vertical",
    featured: true,
    tags: ["classic", "strip", "triple"],
    printConfiguration: { width: 2, height: 4.5, unit: "in", targetPpi: 300 },
  }),
  makeTemplate({
    id: "2x3",
    name: "2x3 Grid",
    description: "4 × 6 inch six-photo postcard collage grid.",
    category: "grid",
    sizeLabel: '4" × 6"',
    width: 1200,
    height: 1800,
    columns: 2,
    rows: 3,
    photoCount: 6,
    layoutType: "grid",
    featured: true,
    tags: ["grid", "6-photo", "4x6"],
    printConfiguration: { width: 4, height: 6, unit: "in", targetPpi: 300 },
  }),
  makeTemplate({
    id: "2x2",
    name: "Grid 4x4",
    description: "Square 4 × 4 inch four-photo grid.",
    category: "grid",
    sizeLabel: '4" × 4"',
    width: 1200,
    height: 1200,
    columns: 2,
    rows: 2,
    photoCount: 4,
    layoutType: "grid",
    featured: true,
    tags: ["grid", "square", "4x4"],
    printConfiguration: { width: 4, height: 4, unit: "in", targetPpi: 300 },
  }),
  makeTemplate({
    id: "1x1",
    name: "Single Photo",
    description: "Full 4 × 6 inch single portrait frame.",
    category: "classic",
    sizeLabel: '4" × 6"',
    width: 1200,
    height: 1800,
    columns: 1,
    rows: 1,
    photoCount: 1,
    layoutType: "single",
    featured: true,
    tags: ["single", "portrait", "4x6"],
    printConfiguration: { width: 4, height: 6, unit: "in", targetPpi: 300 },
  }),
];

export const EXTENDED_STUDIO_TEMPLATES: StudioTemplate[] = [
  // Classic Strips
  makeTemplate({
    id: "2x1-strip",
    name: "Duo Vertical Strip",
    description: "Two tall frames on a classic 2 × 4.5 inch vertical strip.",
    category: "classic",
    sizeLabel: '2" × 4.5"',
    width: 600,
    height: 1350,
    columns: 1,
    rows: 2,
    photoCount: 2,
    layoutType: "vertical",
    tags: ["duo", "strip", "classic"],
    printConfiguration: { width: 2, height: 4.5, unit: "in", targetPpi: 300 },
  }),
  makeTemplate({
    id: "6x1-strip",
    name: "Cinema Six Strip",
    description: "Tall 2 × 8 inch strip with six continuous frames.",
    category: "classic",
    sizeLabel: '2" × 8"',
    width: 600,
    height: 2400,
    columns: 1,
    rows: 6,
    photoCount: 6,
    layoutType: "vertical",
    tags: ["six", "cinema", "strip"],
    printConfiguration: { width: 2, height: 8, unit: "in", targetPpi: 300 },
  }),
  makeTemplate({
    id: "4x1-horizontal",
    name: "Horizontal 4-Cut",
    description: "Wide 6 × 2 inch horizontal strip.",
    category: "classic",
    sizeLabel: '6" × 2"',
    width: 1800,
    height: 600,
    columns: 4,
    rows: 1,
    photoCount: 4,
    marginRatio: 0.025,
    gapRatio: 0.015,
    footerRatio: 0.055,
    layoutType: "horizontal",
    tags: ["horizontal", "strip", "landscape"],
    printConfiguration: { width: 6, height: 2, unit: "in", targetPpi: 300 },
  }),

  // Korean Photobooth
  makeTemplate({
    id: "korean-life4cut",
    name: "Life Four-Cuts",
    description: "Signature Korean 4-cut strip with clean margins and studio footer.",
    category: "korean",
    sizeLabel: '2" × 6"',
    width: 600,
    height: 1800,
    columns: 1,
    rows: 4,
    photoCount: 4,
    marginRatio: 0.06,
    gapRatio: 0.032,
    footerRatio: 0.16,
    borderRadius: 6,
    layoutType: "vertical",
    featured: true,
    defaultTheme: {
      backgroundId: "white",
      frameId: "korean-minimal",
      defaultFilterId: "korean-soft",
      captionText: "LIFE4CUTS",
      captionFont: "Plus Jakarta Sans, sans-serif",
    },
    tags: ["korean", "life4cuts", "인생네컷", "selfie"],
    printConfiguration: { width: 2, height: 6, unit: "in", targetPpi: 300 },
  }),
  makeTemplate({
    id: "korean-2x2-cut",
    name: "Seoul 2×2 Four-Cut",
    description: "Two-column Korean booth card with generous bottom caption band.",
    category: "korean",
    sizeLabel: '4" × 6"',
    width: 1200,
    height: 1800,
    columns: 2,
    rows: 2,
    photoCount: 4,
    marginRatio: 0.05,
    gapRatio: 0.028,
    footerRatio: 0.18,
    borderRadius: 8,
    layoutType: "grid",
    featured: true,
    defaultTheme: {
      backgroundId: "pink-soft",
      frameId: "korean-minimal",
      defaultFilterId: "korean-soft",
      captionText: "SEOUL STUDIO",
    },
    tags: ["korean", "2x2", "four-cut"],
    printConfiguration: { width: 4, height: 6, unit: "in", targetPpi: 300 },
  }),
  makeTemplate({
    id: "korean-black-edition",
    name: "Black Frame 4-Cut",
    description: "High-contrast obsidian Korean photobooth strip.",
    category: "korean",
    sizeLabel: '2" × 6"',
    width: 600,
    height: 1800,
    columns: 1,
    rows: 4,
    photoCount: 4,
    marginRatio: 0.055,
    gapRatio: 0.028,
    footerRatio: 0.15,
    layoutType: "vertical",
    defaultTheme: {
      backgroundId: "charcoal",
      frameId: "korean-minimal",
      frameColor: "#f5f3ec",
      defaultFilterId: "natural-portrait",
      captionText: "NOIR CUTS",
      captionColor: "#f5f3ec",
      backgroundIdOverride: undefined,
    } as Partial<TemplateTheme>,
    tags: ["korean", "black", "minimal"],
    printConfiguration: { width: 2, height: 6, unit: "in", targetPpi: 300 },
  }),
  makeTemplate({
    id: "korean-couple-strip",
    name: "Couple 4-Cut",
    description: "Soft pastel Korean couple strip with gentle rounded corners.",
    category: "korean",
    sizeLabel: '2" × 6"',
    width: 600,
    height: 1800,
    columns: 1,
    rows: 4,
    photoCount: 4,
    marginRatio: 0.055,
    gapRatio: 0.03,
    footerRatio: 0.16,
    borderRadius: 12,
    layoutType: "vertical",
    defaultTheme: {
      backgroundId: "pink-soft",
      frameId: "korean-minimal",
      defaultFilterId: "pastel",
      captionText: "TOGETHER",
    },
    tags: ["couple", "korean", "love", "pastel"],
    printConfiguration: { width: 2, height: 6, unit: "in", targetPpi: 300 },
  }),

  // Polaroid
  makeTemplate({
    id: "polaroid-single",
    name: "Single Instant",
    description: "Authentic square instant-film frame with wide signature chin.",
    category: "polaroid",
    sizeLabel: '3.5" × 4.2"',
    width: 1050,
    height: 1260,
    columns: 1,
    rows: 1,
    photoCount: 1,
    marginRatio: 0.075,
    gapRatio: 0,
    footerRatio: 0.24,
    layoutType: "single",
    featured: true,
    defaultTheme: {
      backgroundId: "warm-paper",
      frameId: "polaroid",
      defaultFilterId: "instant-camera",
      captionText: "Instant Memory",
    },
    tags: ["polaroid", "instant", "analog"],
    printConfiguration: { width: 3.5, height: 4.2, unit: "in", targetPpi: 300 },
  }),
  makeTemplate({
    id: "polaroid-duo",
    name: "Duo Instant Sheet",
    description: "Side-by-side instant prints on a 6 × 4 inch card.",
    category: "polaroid",
    sizeLabel: '6" × 4"',
    width: 1800,
    height: 1200,
    columns: 2,
    rows: 1,
    photoCount: 2,
    marginRatio: 0.045,
    gapRatio: 0.035,
    footerRatio: 0.12,
    layoutType: "horizontal",
    defaultTheme: {
      backgroundId: "warm-paper",
      frameId: "polaroid",
      defaultFilterId: "instant-camera",
      captionText: "Instant Duo",
    },
    tags: ["polaroid", "duo", "instant"],
    printConfiguration: { width: 6, height: 4, unit: "in", targetPpi: 300 },
  }),
  makeTemplate({
    id: "polaroid-quad",
    name: "Instant Quad Collage",
    description: "Four instant frames arranged on a 4 × 6 inch sheet.",
    category: "polaroid",
    sizeLabel: '4" × 6"',
    width: 1200,
    height: 1800,
    columns: 2,
    rows: 2,
    photoCount: 4,
    marginRatio: 0.06,
    gapRatio: 0.04,
    footerRatio: 0.2,
    layoutType: "collage",
    defaultTheme: {
      backgroundId: "warm-paper",
      frameId: "polaroid",
      defaultFilterId: "vintage-film",
      captionText: "Polaroid Collection",
    },
    tags: ["polaroid", "collage", "4-photo"],
    printConfiguration: { width: 4, height: 6, unit: "in", targetPpi: 300 },
  }),

  // Extended Grids
  makeTemplate({
    id: "grid-3x3",
    name: "3 × 3 Grid",
    description: "Nine square frames in a balanced 4 × 4 inch contact grid.",
    category: "grid",
    sizeLabel: '4" × 4"',
    width: 1200,
    height: 1200,
    columns: 3,
    rows: 3,
    photoCount: 9,
    marginRatio: 0.04,
    gapRatio: 0.02,
    footerRatio: 0.08,
    layoutType: "grid",
    tags: ["grid", "3x3", "9-photo"],
    printConfiguration: { width: 4, height: 4, unit: "in", targetPpi: 300 },
  }),
  makeTemplate({
    id: "grid-3x4",
    name: "3 × 4 Archive Grid",
    description: "Twelve sequential poses on a 4 × 6 inch sheet.",
    category: "grid",
    sizeLabel: '4" × 6"',
    width: 1200,
    height: 1800,
    columns: 3,
    rows: 4,
    photoCount: 12,
    marginRatio: 0.04,
    gapRatio: 0.02,
    footerRatio: 0.08,
    layoutType: "grid",
    tags: ["grid", "3x4", "12-photo"],
    printConfiguration: { width: 4, height: 6, unit: "in", targetPpi: 300 },
  }),

  // Social Media
  makeTemplate({
    id: "social-ig-post",
    name: "Instagram Portrait 4:5",
    description: "1080 × 1350 px four-photo social post layout.",
    category: "social",
    sizeLabel: "1080 × 1350 px",
    width: 1080,
    height: 1350,
    columns: 2,
    rows: 2,
    photoCount: 4,
    marginRatio: 0.045,
    gapRatio: 0.025,
    footerRatio: 0.12,
    layoutType: "grid",
    tags: ["social", "instagram", "post", "4:5"],
  }),
  makeTemplate({
    id: "social-ig-story",
    name: "Story Strip 9:16",
    description: "1080 × 1920 px vertical story strip.",
    category: "social",
    sizeLabel: "1080 × 1920 px",
    width: 1080,
    height: 1920,
    columns: 1,
    rows: 3,
    photoCount: 3,
    marginRatio: 0.06,
    gapRatio: 0.03,
    footerRatio: 0.14,
    layoutType: "vertical",
    tags: ["social", "story", "wallpaper", "9:16"],
  }),

  // Editorial
  makeTemplate({
    id: "editorial-magazine",
    name: "Magazine Cover",
    description: "Editorial 4 × 6 cover frame with bold top masthead margin.",
    category: "editorial",
    sizeLabel: '4" × 6"',
    width: 1200,
    height: 1800,
    columns: 1,
    rows: 1,
    photoCount: 1,
    marginRatio: 0.055,
    gapRatio: 0,
    headerRatio: 0.16,
    footerRatio: 0.14,
    layoutType: "single",
    defaultTheme: {
      backgroundId: "warm-paper",
      frameId: "magazine",
      defaultFilterId: "cinematic",
      captionText: "ISSUE NO. 01",
    },
    tags: ["editorial", "magazine", "cover"],
    printConfiguration: { width: 4, height: 6, unit: "in", targetPpi: 300 },
  }),
  makeTemplate({
    id: "editorial-contact-sheet",
    name: "Darkroom Contact Sheet",
    description: "Analog 35mm-inspired contact sheet with 6 frames.",
    category: "editorial",
    sizeLabel: '6" × 4"',
    width: 1800,
    height: 1200,
    columns: 3,
    rows: 2,
    photoCount: 6,
    marginRatio: 0.04,
    gapRatio: 0.022,
    headerRatio: 0.04,
    footerRatio: 0.09,
    layoutType: "grid",
    defaultTheme: {
      backgroundId: "charcoal",
      frameId: "film-negative",
      frameColor: "#e4ee81",
      defaultFilterId: "vintage-film",
      captionText: "CONTACT SHEET 400",
      captionColor: "#f5f3ec",
    },
    tags: ["editorial", "contact-sheet", "film", "analog"],
    printConfiguration: { width: 6, height: 4, unit: "in", targetPpi: 300 },
  }),
  makeTemplate({
    id: "editorial-film-negative",
    name: "Film Negative Strip",
    description: "Dark celluloid vertical strip with vintage sprockets.",
    category: "editorial",
    sizeLabel: '2" × 6"',
    width: 600,
    height: 1800,
    columns: 1,
    rows: 4,
    photoCount: 4,
    marginRatio: 0.08,
    gapRatio: 0.035,
    footerRatio: 0.12,
    layoutType: "vertical",
    defaultTheme: {
      backgroundId: "charcoal",
      frameId: "film-negative",
      defaultFilterId: "grainy-film",
      captionText: "35MM FILM",
      captionColor: "#f5f3ec",
    },
    tags: ["film", "negative", "vintage", "analog"],
    printConfiguration: { width: 2, height: 6, unit: "in", targetPpi: 300 },
  }),

  // Events
  makeTemplate({
    id: "event-wedding",
    name: "Wedding Keepsake",
    description: "Refined 4 × 6 inch three-photo celebration card.",
    category: "events",
    sizeLabel: '4" × 6"',
    width: 1200,
    height: 1800,
    columns: 1,
    rows: 3,
    photoCount: 3,
    marginRatio: 0.065,
    gapRatio: 0.025,
    headerRatio: 0.06,
    footerRatio: 0.16,
    layoutType: "vertical",
    defaultTheme: {
      backgroundId: "warm-paper",
      frameId: "wedding",
      defaultFilterId: "soft",
      captionText: "Forever & Always",
    },
    tags: ["wedding", "event", "keepsake"],
    printConfiguration: { width: 4, height: 6, unit: "in", targetPpi: 300 },
  }),
  makeTemplate({
    id: "event-birthday",
    name: "Birthday Celebration",
    description: "Festive 2 × 6 inch four-cut party strip.",
    category: "events",
    sizeLabel: '2" × 6"',
    width: 600,
    height: 1800,
    columns: 1,
    rows: 4,
    photoCount: 4,
    marginRatio: 0.05,
    gapRatio: 0.028,
    footerRatio: 0.14,
    layoutType: "vertical",
    defaultTheme: {
      backgroundId: "sunset",
      frameId: "gold",
      defaultFilterId: "warm",
      captionText: "HAPPY BIRTHDAY",
    },
    tags: ["birthday", "party", "event"],
    printConfiguration: { width: 2, height: 6, unit: "in", targetPpi: 300 },
  }),
  makeTemplate({
    id: "event-graduation",
    name: "Graduation Memory",
    description: "Classic 4 × 6 inch four-photo commemorative sheet.",
    category: "events",
    sizeLabel: '4" × 6"',
    width: 1200,
    height: 1800,
    columns: 2,
    rows: 2,
    photoCount: 4,
    marginRatio: 0.055,
    gapRatio: 0.03,
    footerRatio: 0.16,
    layoutType: "grid",
    defaultTheme: {
      backgroundId: "blue-soft",
      frameId: "gold",
      defaultFilterId: "natural-portrait",
      captionText: "CLASS OF 2026",
    },
    tags: ["graduation", "event", "commemorative"],
    printConfiguration: { width: 4, height: 6, unit: "in", targetPpi: 300 },
  }),

  // Utility
  makeTemplate({
    id: "utility-id-sheet",
    name: "ID / Passport Format Sheet",
    description:
      "4 × 6 inch sheet with 2×2 inch (600 × 600 px at 300 PPI) formatting slots. Formatting tool only; does not guarantee official government compliance.",
    category: "utility",
    sizeLabel: '4" × 6"',
    width: 1200,
    height: 1800,
    columns: 2,
    rows: 2,
    photoCount: 4,
    marginRatio: 0.05,
    gapRatio: 0.03,
    footerRatio: 0.1,
    layoutType: "grid",
    defaultTheme: {
      backgroundId: "white",
      frameId: "none",
      defaultFilterId: "original",
      captionText: "2×2 in ID Formatting Sheet (Non-official)",
    },
    tags: ["id", "passport", "utility", "print"],
    printConfiguration: {
      width: 4,
      height: 6,
      unit: "in",
      targetPpi: 300,
      disclaimer:
        "Formatting helper only. Always verify official government photo guidelines, background rules, and cropping tolerances for your jurisdiction.",
    },
  }),
];

export const ALL_STUDIO_TEMPLATES: StudioTemplate[] = [
  ...CORE_LEGACY_TEMPLATES,
  ...EXTENDED_STUDIO_TEMPLATES,
];

export function getStudioTemplate(
  id: string,
  customTemplates: StudioTemplate[] = [],
): StudioTemplate {
  return (
    customTemplates.find((t) => t.id === id) ??
    ALL_STUDIO_TEMPLATES.find((t) => t.id === id) ??
    ALL_STUDIO_TEMPLATES[0]
  );
}

export function buildCustomStudioTemplate(input: {
  id?: string;
  name: string;
  description?: string;
  width: number;
  height: number;
  columns: number;
  rows: number;
  photoCount: number;
  marginRatio?: number;
  gapRatio?: number;
  footerRatio?: number;
  borderRadius?: number;
  backgroundId?: string;
  frameId?: string;
  captionText?: string;
  printWidthIn?: number;
  printHeightIn?: number;
}): StudioTemplate {
  const safeWidth = Math.max(300, Math.min(3600, Math.round(input.width)));
  const safeHeight = Math.max(300, Math.min(3600, Math.round(input.height)));
  const safeCols = Math.max(1, Math.min(6, Math.round(input.columns)));
  const safeRows = Math.max(1, Math.min(8, Math.round(input.rows)));
  const maxSlots = Math.min(16, safeCols * safeRows);
  const safeCount = Math.max(1, Math.min(maxSlots, Math.round(input.photoCount)));

  return {
    ...makeTemplate({
      id: input.id || `custom-${crypto.randomUUID().slice(0, 8)}`,
      name: input.name.trim() || "Custom Template",
      description: input.description?.trim() || "User-configured layout.",
      category: "custom",
      sizeLabel:
        input.printWidthIn && input.printHeightIn
          ? `${input.printWidthIn}" × ${input.printHeightIn}"`
          : `${safeWidth} × ${safeHeight} px`,
      width: safeWidth,
      height: safeHeight,
      columns: safeCols,
      rows: safeRows,
      photoCount: safeCount,
      marginRatio: input.marginRatio ?? 0.045,
      gapRatio: input.gapRatio ?? 0.025,
      footerRatio: input.footerRatio ?? 0.12,
      borderRadius: input.borderRadius ?? 0,
      layoutType:
        safeCount === 1
          ? "single"
          : safeCols === 1
            ? "vertical"
            : safeRows === 1
              ? "horizontal"
              : "grid",
      defaultTheme: {
        backgroundId: input.backgroundId ?? "white",
        frameId: input.frameId ?? "none",
        captionText: input.captionText ?? "Photo Booth",
      },
      tags: ["custom"],
      printConfiguration:
        input.printWidthIn && input.printHeightIn
          ? {
              width: input.printWidthIn,
              height: input.printHeightIn,
              unit: "in",
              targetPpi: 300,
            }
          : undefined,
    }),
    isCustom: true,
  };
}
