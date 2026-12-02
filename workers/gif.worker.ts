import { GIFEncoder, applyPalette, quantize } from "gifenc";

export interface GifWorkerRequest {
  width: number;
  height: number;
  delayMs: number;
  maxColors: number;
  repeat: number; // 0 = infinite
  frames: ArrayBuffer[]; // RGBA pixel buffers
}

self.onmessage = (event: MessageEvent<GifWorkerRequest>) => {
  try {
    const { width, height, delayMs, maxColors, repeat, frames } = event.data;
    const gif = GIFEncoder();
    const total = frames.length;

    for (let i = 0; i < total; i++) {
      const rgba = new Uint8ClampedArray(frames[i]);
      const palette = quantize(rgba, maxColors, { format: "rgba4444" });
      const index = applyPalette(rgba, palette, "rgba4444");
      gif.writeFrame(index, width, height, {
        palette,
        delay: delayMs,
        repeat: i === 0 ? repeat : undefined,
      });
      self.postMessage({
        type: "progress",
        progress: (i + 1) / total,
      });
    }

    gif.finish();
    const bytes = gif.bytes();
    const copy = new Uint8Array(bytes);
    self.postMessage(
      { type: "done", buffer: copy.buffer },
      { transfer: [copy.buffer] },
    );
  } catch (err) {
    self.postMessage({
      type: "error",
      message: err instanceof Error ? err.message : "GIF encoding failed",
    });
  }
};
