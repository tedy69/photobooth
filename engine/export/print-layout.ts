export interface PrintSheetOptions {
  pageSize: "2x6" | "4x6" | "5x7" | "6x8" | "a5" | "a4";
  orientation: "portrait" | "landscape";
  targetPpi: 150 | 300;
  bleedMm: number;
  cropMarks: boolean;
  copiesPerPage: number;
}

const PAGE_DIMENSIONS_IN: Record<
  PrintSheetOptions["pageSize"],
  { w: number; h: number }
> = {
  "2x6": { w: 2, h: 6 },
  "4x6": { w: 4, h: 6 },
  "5x7": { w: 5, h: 7 },
  "6x8": { w: 6, h: 8 },
  a5: { w: 5.83, h: 8.27 },
  a4: { w: 8.27, h: 11.69 },
};

export function getPrintPageInches(options: PrintSheetOptions) {
  const base = PAGE_DIMENSIONS_IN[options.pageSize];
  return options.orientation === "landscape"
    ? { widthIn: base.h, heightIn: base.w }
    : { widthIn: base.w, heightIn: base.h };
}

export function getPrintLayout(options: PrintSheetOptions, aspect: number) {
  const { widthIn, heightIn } = getPrintPageInches(options);
  const bleedIn = options.bleedMm / 25.4;
  const safeW = Math.max(0.5, widthIn - bleedIn * 2);
  const safeH = Math.max(0.5, heightIn - bleedIn * 2);
  const copies = Math.max(1, Math.min(4, options.copiesPerPage));
  const cols = copies >= 2 && widthIn >= heightIn * 0.6 ? copies : 1;
  const rows = Math.ceil(copies / cols);
  const cellW = safeW / cols;
  const cellH = safeH / rows;
  const drawW = Math.min(cellW - 0.1, (cellH - 0.1) * aspect);
  const drawH = drawW / aspect;
  const placements = Array.from({ length: copies }, (_, i) => ({
    x: bleedIn + (i % cols) * cellW + (cellW - drawW) / 2,
    y: bleedIn + Math.floor(i / cols) * cellH + (cellH - drawH) / 2,
    drawW,
    drawH,
  }));
  return { widthIn, heightIn, placements };
}
