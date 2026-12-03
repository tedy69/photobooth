import { GIFEncoder, applyPalette, quantize } from "gifenc";
import { computeSlotCrop, getEditedPhotoSource } from "@/engine/rendering/fabric-renderer";
import { readFilteredFrame, setFrameBlur } from "@/engine/filters/pipeline";
import type { PhotoFilterConfig, PhotoSlot } from "@/types/studio";

export type GifPlaybackMode = "loop" | "ping-pong" | "reverse";

export interface GifEncodeOptions {
  width: number;
  height: number;
  fps: number;
  quality: "draft" | "standard" | "high";
  playbackMode: GifPlaybackMode;
  speedMultiplier?: number;
  signal?: AbortSignal;
  onProgress?: (progress: number) => void;
}

export function estimateGifSizeBytes(
  width: number,
  height: number,
  frameCount: number,
  quality: GifEncodeOptions["quality"],
): number {
  const bpp = quality === "high" ? 0.55 : quality === "standard" ? 0.4 : 0.25;
  return Math.round(width * height * frameCount * bpp);
}

export function orderFramesForPlayback<T>(
  frames: T[],
  mode: GifPlaybackMode,
): T[] {
  if (frames.length <= 1 || mode === "loop") return frames;
  if (mode === "reverse") return [...frames].reverse();
  // ping-pong
  if (frames.length === 2) return [frames[0], frames[1]];
  return [...frames, ...frames.slice(1, -1).reverse()];
}

export async function encodeRgbaFramesToGif(
  rawFrames: Uint8ClampedArray[],
  options: GifEncodeOptions,
): Promise<Blob> {
  const ordered = orderFramesForPlayback(rawFrames, options.playbackMode);
  const speed = Math.max(0.25, Math.min(3, options.speedMultiplier ?? 1));
  const delayMs = Math.max(20, Math.round(1000 / (options.fps * speed)));
  const maxColors =
    options.quality === "high" ? 256 : options.quality === "standard" ? 128 : 64;

  if (typeof Worker !== "undefined") {
    try {
      return await encodeInWorker(ordered, {
        ...options,
        delayMs,
        maxColors,
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") throw err;
      /* Fall back to main-thread chunked encoding if Worker init fails */
    }
  }

  return encodeOnMainThread(ordered, {
    ...options,
    delayMs,
    maxColors,
  });
}

function encodeInWorker(
  frames: Uint8ClampedArray[],
  params: GifEncodeOptions & { delayMs: number; maxColors: number },
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(
      new URL("../../workers/gif.worker.ts", import.meta.url),
    );
    const cleanup = () => {
      params.signal?.removeEventListener("abort", onAbort);
      worker.terminate();
    };
    const onAbort = () => {
      cleanup();
      reject(new DOMException("Cancelled", "AbortError"));
    };
    params.signal?.addEventListener("abort", onAbort, { once: true });
    if (params.signal?.aborted) {
      onAbort();
      return;
    }

    worker.onmessage = (
      event: MessageEvent<
        | { type: "progress"; progress: number }
        | { type: "done"; buffer: ArrayBuffer }
        | { type: "error"; message: string }
      >,
    ) => {
      const msg = event.data;
      if (msg.type === "progress") {
        params.onProgress?.(msg.progress);
      } else if (msg.type === "done") {
        cleanup();
        resolve(new Blob([msg.buffer], { type: "image/gif" }));
      } else if (msg.type === "error") {
        cleanup();
        reject(new Error(msg.message));
      }
    };

    worker.onerror = () => {
      cleanup();
      reject(new Error("GIF Worker failed"));
    };

    const buffers = frames.map((f) => {
      const copy = new Uint8ClampedArray(f);
      return copy.buffer;
    });
    worker.postMessage(
      {
        width: params.width,
        height: params.height,
        delayMs: params.delayMs,
        maxColors: params.maxColors,
        repeat: 0,
        frames: buffers,
      },
      buffers,
    );
  });
}

async function encodeOnMainThread(
  frames: Uint8ClampedArray[],
  params: GifEncodeOptions & { delayMs: number; maxColors: number },
): Promise<Blob> {
  const gif = GIFEncoder();
  for (let i = 0; i < frames.length; i++) {
    if (params.signal?.aborted) {
      throw new DOMException("Cancelled", "AbortError");
    }
    const palette = quantize(frames[i], params.maxColors, {
      format: "rgba4444",
    });
    const index = applyPalette(frames[i], palette, "rgba4444");
    gif.writeFrame(index, params.width, params.height, {
      palette,
      delay: params.delayMs,
      repeat: i === 0 ? 0 : undefined,
    });
    params.onProgress?.((i + 1) / frames.length);
    await new Promise((r) => setTimeout(r, 0));
  }
  gif.finish();
  return new Blob([Uint8Array.from(gif.bytes())], { type: "image/gif" });
}

export async function captureGifFramesFromVideo(params: {
  video: HTMLVideoElement;
  durationMs: number;
  fps: number;
  width: number;
  height: number;
  mirror: boolean;
  filter?: PhotoFilterConfig;
  signal?: AbortSignal;
  onCaptureProgress?: (progress: number) => void;
}): Promise<Uint8ClampedArray[]> {
  const { video, durationMs, fps, width, height, mirror, signal } = params;
  const totalFrames = Math.max(2, Math.round((durationMs / 1000) * fps));
  const intervalMs = Math.round(1000 / fps);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Canvas unavailable for GIF capture");

  const frames: Uint8ClampedArray[] = [];
  for (let i = 0; i < totalFrames; i++) {
    if (signal?.aborted) throw new DOMException("Cancelled", "AbortError");
    ctx.save();
    ctx.clearRect(0, 0, width, height);
    setFrameBlur(ctx, params.filter);
    if (mirror) {
      ctx.translate(width, 0);
      ctx.scale(-1, 1);
    }
    // Cover-crop video frame into target GIF dimensions
    const vw = video.videoWidth || width;
    const vh = video.videoHeight || height;
    const scale = Math.max(width / vw, height / vh);
    const dw = vw * scale;
    const dh = vh * scale;
    ctx.drawImage(video, (width - dw) / 2, (height - dh) / 2, dw, dh);
    ctx.restore();
    frames.push(readFilteredFrame(ctx, params.filter).data);
    params.onCaptureProgress?.((i + 1) / totalFrames);

    if (i < totalFrames - 1) {
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => {
          signal?.removeEventListener("abort", abort);
          resolve();
        }, intervalMs);
        const abort = () => {
          clearTimeout(timer);
          reject(new DOMException("Cancelled", "AbortError"));
        };
        signal?.addEventListener("abort", abort, { once: true });
      });
    }
  }
  return frames;
}

export async function createAnimatedGifFromPhotos(
  photos: PhotoSlot[],
  options: GifEncodeOptions,
): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = options.width;
  canvas.height = options.height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Canvas unavailable");

  const rawFrames: Uint8ClampedArray[] = [];
  for (const photo of photos) {
    if (options.signal?.aborted) {
      throw new DOMException("Cancelled", "AbortError");
    }
    const img = await getEditedPhotoSource(photo, options.signal);
    ctx.fillStyle = "#fffef9";
    ctx.fillRect(0, 0, options.width, options.height);
    const sourceWidth = img instanceof HTMLImageElement ? img.naturalWidth : img.width;
    const sourceHeight = img instanceof HTMLImageElement ? img.naturalHeight : img.height;
    const crop = computeSlotCrop(
      sourceWidth, sourceHeight,
      { id: photo.slotId, x: 0, y: 0, width: options.width, height: options.height },
      photo.crop.zoom, photo.crop.offsetX, photo.crop.offsetY,
    );
    ctx.save();
    ctx.translate(photo.transform.flipX ? options.width : 0, photo.transform.flipY ? options.height : 0);
    ctx.scale(photo.transform.flipX ? -1 : 1, photo.transform.flipY ? -1 : 1);
    ctx.drawImage(img, crop.cropX, crop.cropY, crop.width, crop.height, 0, 0, options.width, options.height);
    ctx.restore();
    rawFrames.push(ctx.getImageData(0, 0, options.width, options.height).data);
  }
  return encodeRgbaFramesToGif(rawFrames, options);
}
