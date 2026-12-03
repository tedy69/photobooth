import { exportRasterSize } from "./raster-size";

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
  a5: { w: 148 / 25.4, h: 210 / 25.4 },
  a4: { w: 210 / 25.4, h: 297 / 25.4 },
};

export function getPrintPageInches(options: PrintSheetOptions) {
  const base = PAGE_DIMENSIONS_IN[options.pageSize];
  return options.orientation === "landscape"
    ? { widthIn: base.h, heightIn: base.w }
    : { widthIn: base.w, heightIn: base.h };
}

export function getPrintLayout(options: PrintSheetOptions, aspect: number) {
  const { widthIn, heightIn } = getPrintPageInches(options);
  const bleedIn = Math.max(0, Math.min((Math.min(widthIn, heightIn) - 0.5) / 2, options.bleedMm / 25.4));
  const safeW = widthIn - bleedIn * 2;
  const safeH = heightIn - bleedIn * 2;
  const copies = Math.max(1, Math.min(4, Math.floor(options.copiesPerPage)));
  const padding = options.cropMarks ? 0.16 : copies === 1 ? 0 : 0.10;
  const [best] = Array.from({ length: copies }, (_, index) => {
    const cols = index + 1;
    const cellW = safeW / cols;
    const cellH = safeH / Math.ceil(copies / cols);
    const drawW = Math.min(cellW - Math.min(padding, cellW / 2), (cellH - Math.min(padding, cellH / 2)) * aspect);
    return { cols, cellW, cellH, drawW };
  }).sort((a, b) => b.drawW - a.drawW);
  const { cols, cellW, cellH, drawW } = best;
  const drawH = drawW / aspect;
  const placements = Array.from({ length: copies }, (_, i) => ({
    x: bleedIn + (i % cols) * cellW + (cellW - drawW) / 2,
    y: bleedIn + Math.floor(i / cols) * cellH + (cellH - drawH) / 2,
    drawW,
    drawH,
  }));
  const marks = options.cropMarks ? placements.flatMap(({ x, y, drawW, drawH }) => {
    const right = x + drawW;
    const bottom = y + drawH;
    const leftEdge = Math.max(0, x - 0.08);
    const topEdge = Math.max(0, y - 0.08);
    const rightEdge = Math.min(widthIn, right + 0.08);
    const bottomEdge = Math.min(heightIn, bottom + 0.08);
    return [
      [leftEdge, y, x, y], [x, topEdge, x, y],
      [right, y, rightEdge, y], [right, topEdge, right, y],
      [leftEdge, bottom, x, bottom], [x, bottom, x, bottomEdge],
      [right, bottom, rightEdge, bottom], [right, bottom, right, bottomEdge],
    ] as const;
  }) : [];
  return { widthIn, heightIn, placements, marks };
}


export function getPrintRaster(options: PrintSheetOptions, width: number, height: number) {
  const layout = getPrintLayout(options, width / height);
  const { drawW, drawH } = layout.placements[0];
  const raster = exportRasterSize(width, height, options.targetPpi * drawW / width);
  const ppi = Math.floor(Math.min(raster.width / drawW, raster.height / drawH) + 0.000001);
  return { layout, raster, ppi };
}
