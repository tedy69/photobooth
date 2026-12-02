import { loadImageCached } from "@/engine/rendering/fabric-renderer";
import type { PhotoSegmentationConfig } from "@/types/studio";

export interface SegmentationStatus {
  stage: "idle" | "loading-model" | "processing" | "ready" | "error";
  engine: "mediapipe" | "portrait-vignette-fallback";
  message?: string;
}

/**
 * Applies a local radial portrait mask with edge-color weighting.
 */
export async function processLocalBackgroundRemoval(params: {
  src: string;
  config: PhotoSegmentationConfig;
  signal?: AbortSignal;
  onStatus?: (status: SegmentationStatus) => void;
}): Promise<{ dataUrl: string; engine: SegmentationStatus["engine"] }> {
  const { src, config, signal, onStatus } = params;
  onStatus?.({ stage: "processing", engine: "portrait-vignette-fallback" });

  const img = await loadImageCached(src, signal);
  if (signal?.aborted) throw new DOMException("Cancelled", "AbortError");

  const width = Math.min(960, img.naturalWidth || img.width);
  const height = Math.max(
    1,
    Math.round(((img.naturalHeight || img.height) / (img.naturalWidth || 1)) * width),
  );

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Canvas unavailable for segmentation.");

  // Background layer
  if (config.mode === "solid") {
    ctx.fillStyle = config.color || "#f5f3ec";
    ctx.fillRect(0, 0, width, height);
  } else if (config.mode === "gradient") {
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, config.color || "#fce7f3");
    grad.addColorStop(1, config.secondaryColor || "#dbeafe");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  } else if (config.mode === "blur") {
    ctx.save();
    ctx.filter = `blur(${Math.max(6, config.blurAmount ?? 16)}px)`;
    ctx.drawImage(img, 0, 0, width, height);
    ctx.restore();
  }

  // Foreground portrait extraction canvas
  const fgCanvas = document.createElement("canvas");
  fgCanvas.width = width;
  fgCanvas.height = height;
  const fgCtx = fgCanvas.getContext("2d", { willReadFrequently: true });
  if (!fgCtx) throw new Error("Foreground canvas unavailable.");
  fgCtx.drawImage(img, 0, 0, width, height);

  // Build soft subject alpha mask using edge-contrast + centered portrait prior
  const fgData = fgCtx.getImageData(0, 0, width, height);
  const pixels = fgData.data;
  const cx = width * 0.5;
  const cy = height * 0.45;
  const rx = width * 0.34;
  const ry = height * 0.44;
  const feather = Math.max(0.08, (config.feather ?? 8) / 25);

  // Estimate border background color from outer edges
  let br = 0;
  let bg = 0;
  let bb = 0;
  let borderSamples = 0;
  for (let x = 0; x < width; x += 4) {
    const topIdx = x * 4;
    const botIdx = ((height - 1) * width + x) * 4;
    br += pixels[topIdx] + pixels[botIdx];
    bg += pixels[topIdx + 1] + pixels[botIdx + 1];
    bb += pixels[topIdx + 2] + pixels[botIdx + 2];
    borderSamples += 2;
  }
  br /= borderSamples || 1;
  bg /= borderSamples || 1;
  bb /= borderSamples || 1;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const dx = (x - cx) / rx;
      const dy = (y - cy) / ry;
      const radial = Math.sqrt(dx * dx + dy * dy);

      const dr = pixels[idx] - br;
      const dg = pixels[idx + 1] - bg;
      const db = pixels[idx + 2] - bb;
      const colorDist = Math.sqrt(dr * dr + dg * dg + db * db) / 441;

      // Combine spatial subject prior with border color separation
      let alpha = 1;
      if (radial > 1.15) {
        const edgeWeight = Math.min(1, (radial - 1.15) / feather);
        const bgLikelihood = colorDist < 0.14 ? 1 : Math.max(0, 1 - colorDist * 2.4);
        alpha = Math.max(0, 1 - edgeWeight * (0.45 + 0.55 * bgLikelihood));
      } else if (radial > 0.85 && colorDist < 0.08) {
        alpha = 0.65;
      }
      pixels[idx + 3] = Math.round(pixels[idx + 3] * alpha);
    }
  }
  fgCtx.putImageData(fgData, 0, 0);

  if (config.mode === "transparent") {
    ctx.clearRect(0, 0, width, height);
  }
  ctx.drawImage(fgCanvas, 0, 0);

  onStatus?.({
    stage: "ready",
    engine: "portrait-vignette-fallback",
    message:
      "Processed locally in-browser. Complex hair, low light, or busy backgrounds may show soft edges.",
  });
  return {
    dataUrl: canvas.toDataURL("image/png"),
    engine: "portrait-vignette-fallback",
  };
}
