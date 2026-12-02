import { zip, zipSync, strToU8 } from "fflate";
import { exportStudioDocumentBlob } from "@/engine/rendering/fabric-renderer";
import { dataUrlToBlob } from "@/storage/migration";
import type { StudioDocument, StudioTemplate } from "@/types/studio";
import type { WorkspaceAssets } from "@/storage/workspace";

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

/**
 * Exports a print-ready PDF using lazy-loaded jsPDF with explicit physical dimensions & optional crop marks.
 */
export async function exportPrintReadyPdf(
  doc: StudioDocument,
  printOptions: PrintSheetOptions,
  options?: {
    signal?: AbortSignal;
    customTemplates?: StudioTemplate[];
  },
): Promise<Blob> {
  const [{ jsPDF }, { blob: imageBlob, width: imgW, height: imgH }] =
    await Promise.all([
      import("jspdf"),
      exportStudioDocumentBlob(doc, {
        format: "png",
        quality: 0.98,
        multiplier: printOptions.targetPpi >= 300 ? 1 : 0.75,
        signal: options?.signal,
        customTemplates: options?.customTemplates,
      }),
    ]);

  if (options?.signal?.aborted) {
    throw new DOMException("Cancelled", "AbortError");
  }

  const { widthIn, heightIn } = getPrintPageInches(printOptions);
  const pdf = new jsPDF({
    orientation: printOptions.orientation,
    unit: "in",
    format: [widthIn, heightIn],
    compress: true,
  });

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Failed to encode image for PDF"));
    reader.readAsDataURL(imageBlob);
  });

  const bleedIn = printOptions.bleedMm / 25.4;
  const safeW = Math.max(0.5, widthIn - bleedIn * 2);
  const safeH = Math.max(0.5, heightIn - bleedIn * 2);
  const copies = Math.max(1, Math.min(4, printOptions.copiesPerPage));

  const cols = copies >= 2 && widthIn >= heightIn * 0.6 ? copies : 1;
  const rows = Math.ceil(copies / cols);
  const cellW = safeW / cols;
  const cellH = safeH / rows;
  const aspect = imgW / (imgH || 1);

  for (let i = 0; i < copies; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const maxW = cellW - 0.1;
    const maxH = cellH - 0.1;
    let drawW = maxW;
    let drawH = drawW / aspect;
    if (drawH > maxH) {
      drawH = maxH;
      drawW = drawH * aspect;
    }
    const x = bleedIn + col * cellW + (cellW - drawW) / 2;
    const y = bleedIn + row * cellH + (cellH - drawH) / 2;
    pdf.addImage(dataUrl, "PNG", x, y, drawW, drawH, undefined, "FAST");

    if (printOptions.cropMarks) {
      pdf.setDrawColor(100);
      pdf.setLineWidth(0.008);
      const m = 0.08;
      // Top-left & bottom-right crop tick marks
      pdf.line(x - m, y, x, y);
      pdf.line(x, y - m, x, y);
      pdf.line(x + drawW, y, x + drawW + m, y);
      pdf.line(x + drawW, y - m, x + drawW, y);
      pdf.line(x - m, y + drawH, x, y + drawH);
      pdf.line(x, y + drawH, x, y + drawH + m);
      pdf.line(x + drawW, y + drawH, x + drawW + m, y + drawH);
      pdf.line(x + drawW, y + drawH, x + drawW, y + drawH + m);
    }
  }

  return pdf.output("blob");
}

/**
 * Exports a ZIP bundle containing the final composition plus every individual raw photo slot.
 */
export async function exportCompositionZipBundle(
  doc: StudioDocument,
  options?: {
    format?: "png" | "jpeg" | "webp";
    quality?: number;
    multiplier?: number;
    signal?: AbortSignal;
    customTemplates?: StudioTemplate[];
  },
): Promise<Blob> {
  const format = options?.format ?? "png";
  const { blob: compBlob } = await exportStudioDocumentBlob(doc, {
    ...options,
    format,
  });

  const entries: Record<string, Uint8Array> = {};
  const ext = format === "jpeg" ? "jpg" : format;
  entries[`composition.${ext}`] = new Uint8Array(await compBlob.arrayBuffer());

  for (let i = 0; i < doc.photos.length; i++) {
    const src = doc.photos[i].src;
    if (!src) continue;
    let photoBlob: Blob | null = null;
    if (src.startsWith("data:")) {
      photoBlob = dataUrlToBlob(src);
    } else {
      const res = await fetch(src);
      if (res.ok) photoBlob = await res.blob();
    }
    if (photoBlob) {
      const pExt = photoBlob.type.includes("png") ? "png" : "jpg";
      entries[`photos/photo-${String(i + 1).padStart(2, "0")}.${pExt}`] =
        new Uint8Array(await photoBlob.arrayBuffer());
    }
  }

  entries["info.txt"] = strToU8(
    `Photobooth Studio Export\nTemplate: ${doc.templateId}\nDimensions: ${doc.dimensions.width}x${doc.dimensions.height}px\nExported: ${new Date().toISOString()}\n`,
  );

  const zipped = zipSync(entries, { level: 6 });
  return new Blob([Uint8Array.from(zipped)], { type: "application/zip" });
}

export async function exportOriginalPhotos(
  sources: string[],
  assets: WorkspaceAssets,
  signal: AbortSignal,
): Promise<Blob> {
  const entries: Record<string, Uint8Array> = {};
  let totalBytes = 0;
  for (const [index, source] of sources.entries()) {
    signal.throwIfAborted();
    const { blob, name } = await assets.getOriginal(source);
    totalBytes += blob.size;
    if (totalBytes > 120 * 1024 * 1024) throw new Error("Photo bundle exceeds 120 MB");
    const extension = blob.type === "image/jpeg" ? "jpg" : blob.type.split("/")[1];
    const filename = name?.replace(/[\\/:*?"<>|]/g, "_") || `original.${extension}`;
    entries[`${String(index + 1).padStart(2, "0")}-${filename}`] = new Uint8Array(await blob.arrayBuffer());
  }
  signal.throwIfAborted();
  const zipped = await new Promise<Uint8Array>((resolve, reject) => {
    const cancel = () => {
      stop();
      reject(signal.reason);
    };
    const stop = zip(entries, { level: 0 }, (error, result) => {
      signal.removeEventListener("abort", cancel);
      if (error) reject(error);
      else resolve(result);
    });
    signal.addEventListener("abort", cancel, { once: true });
  });
  return new Blob([Uint8Array.from(zipped)], { type: "application/zip" });
}

export async function shareBlobNatively(
  blob: Blob,
  filename: string,
  title = "Photo Booth Strip",
): Promise<boolean> {
  if (
    typeof navigator === "undefined" ||
    typeof navigator.share !== "function"
  ) {
    return false;
  }
  const file = new File([blob], filename, { type: blob.type || "image/png" });
  if (
    typeof navigator.canShare === "function" &&
    !navigator.canShare({ files: [file] })
  ) {
    return false;
  }
  await navigator.share({
    title,
    files: [file],
  });
  return true;
}

export async function copyBlobToClipboard(blob: Blob): Promise<boolean> {
  if (
    typeof navigator === "undefined" ||
    !navigator.clipboard?.write ||
    typeof ClipboardItem === "undefined"
  ) {
    return false;
  }
  const pngBlob =
    blob.type === "image/png" ? blob : await convertBlobToPng(blob);
  await navigator.clipboard.write([new ClipboardItem({ "image/png": pngBlob })]);
  return true;
}

async function convertBlobToPng(blob: Blob): Promise<Blob> {
  const url = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Clipboard conversion failed"));
      el.src = url;
    });
    const canvas = document.createElement("canvas");
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unavailable");
    ctx.drawImage(img, 0, 0);
    const out = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/png"),
    );
    if (!out) throw new Error("PNG encode failed");
    return out;
  } finally {
    URL.revokeObjectURL(url);
  }
}
