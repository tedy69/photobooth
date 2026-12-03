import { loadImageCached } from "@/engine/rendering/fabric-renderer";
import { blobToDataUrl } from "@/storage/migration";
import type { PhotoSegmentationConfig } from "@/types/studio";
import type { PersonSegmenter, SegmentationStage } from "./person-segmenter";

function context(width: number, height: number, readFrequently = false) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: readFrequently });
  if (!ctx) throw new Error("Canvas unavailable");
  return ctx;
}

async function encode(ctx: CanvasRenderingContext2D) {
  try {
    const blob = await new Promise<Blob>((resolve, reject) => {
      ctx.canvas.toBlob((value) => {
        if (value) resolve(value);
        else reject(new Error("Could not encode the processed photo"));
      }, "image/png");
    });
    return await blobToDataUrl(blob);
  } finally {
    ctx.canvas.width = 0;
    ctx.canvas.height = 0;
  }
}

function sized(image: HTMLImageElement, maximum: number) {
  const scale = Math.min(
    1,
    maximum / Math.max(image.naturalWidth, image.naturalHeight),
  );
  return {
    width: Math.max(1, Math.round(image.naturalWidth * scale)),
    height: Math.max(1, Math.round(image.naturalHeight * scale)),
  };
}

function drawCover(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  width: number,
  height: number,
) {
  const scale = Math.max(
    width / image.naturalWidth,
    height / image.naturalHeight,
  );
  const scaledWidth = image.naturalWidth * scale;
  const scaledHeight = image.naturalHeight * scale;
  ctx.drawImage(
    image,
    (width - scaledWidth) / 2,
    (height - scaledHeight) / 2,
    scaledWidth,
    scaledHeight,
  );
}

function drawSoftened(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  width: number,
  height: number,
  radius: number,
) {
  if (
    radius > 0 &&
    typeof (ctx as Partial<CanvasRenderingContext2D>).filter !== "string"
  ) {
    const scale = 1 / Math.max(1, radius);
    const small = context(
      Math.max(1, Math.round(width * scale)),
      Math.max(1, Math.round(height * scale)),
    );
    small.drawImage(image, 0, 0, small.canvas.width, small.canvas.height);
    ctx.drawImage(small.canvas, 0, 0, width, height);
    small.canvas.width = 0;
    return;
  }
  ctx.save();
  if (radius > 0) ctx.filter = `blur(${radius}px)`;
  ctx.drawImage(image, 0, 0, width, height);
  ctx.restore();
}

async function createMask(
  image: HTMLImageElement,
  segmenter: PersonSegmenter,
  signal: AbortSignal,
  report: (stage: SegmentationStage) => void,
) {
  const { width, height } = sized(image, 512);
  const input = context(width, height, true);
  input.drawImage(image, 0, 0, width, height);
  const pixels = input.getImageData(0, 0, width, height);
  input.canvas.width = 0;
  const mask = await segmenter.segment(pixels, signal, report);
  signal.throwIfAborted();
  const output = context(mask.width, mask.height);
  const rgba = output.createImageData(mask.width, mask.height);
  for (let index = 0; index < mask.alpha.length; index++)
    rgba.data[index * 4 + 3] = mask.alpha[index];
  output.putImageData(rgba, 0, 0);
  return encode(output);
}

export async function applyPersonBackground({
  originalSrc,
  config,
  segmenter,
  signal,
  report,
}: {
  originalSrc: string;
  config: PhotoSegmentationConfig;
  segmenter: PersonSegmenter;
  signal: AbortSignal;
  report: (stage: SegmentationStage) => void;
}) {
  const image = await loadImageCached(originalSrc, signal);
  signal.throwIfAborted();
  const maskSrc =
    config.maskAssetId ?? (await createMask(image, segmenter, signal, report));
  report("processing");
  const [mask, replacement] = await Promise.all([
    loadImageCached(maskSrc, signal),
    config.mode === "image" && config.backgroundSrc
      ? loadImageCached(config.backgroundSrc, signal)
      : undefined,
  ]);
  signal.throwIfAborted();
  const { width, height } = sized(image, 2048);
  const output = context(width, height);
  const foreground = context(width, height);
  try {
    if (config.mode === "solid") {
      output.fillStyle = config.color ?? "#f5f3ec";
      output.fillRect(0, 0, width, height);
    } else if (config.mode === "gradient") {
      const gradient = output.createLinearGradient(0, 0, width, height);
      gradient.addColorStop(0, config.color ?? "#f5f3ec");
      gradient.addColorStop(1, config.secondaryColor ?? "#dbeafe");
      output.fillStyle = gradient;
      output.fillRect(0, 0, width, height);
    } else if (config.mode === "blur") {
      output.drawImage(image, 0, 0, width, height);
      drawSoftened(
        output,
        image,
        width,
        height,
        ((config.blurAmount ?? 16) * Math.max(width, height)) / 960,
      );
    } else if (replacement) {
      drawCover(output, replacement, width, height);
    }

    drawSoftened(
      foreground,
      mask,
      width,
      height,
      ((config.feather ?? 4) * Math.max(width, height)) / 960,
    );
    foreground.globalCompositeOperation = "source-in";
    foreground.drawImage(image, 0, 0, width, height);
    output.drawImage(foreground.canvas, 0, 0);
    const dataUrl = await encode(output);
    signal.throwIfAborted();
    return { dataUrl, maskSrc };
  } finally {
    foreground.canvas.width = 0;
    output.canvas.width = 0;
  }
}
