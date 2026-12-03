import { loadImageCached } from "@/engine/rendering/fabric-renderer";
import { isNeutralFilterConfig, readFilteredFrame, setFrameBlur } from "@/engine/filters/pipeline";
import type { PhotoFilterConfig } from "@/types/studio";

export interface VideoSupportInfo {
  mediaRecorderSupported: boolean;
  webmSupported: boolean;
  mp4Supported: boolean;
  preferredMimeType: string | null;
}
export function detectVideoCaptureSupport(): VideoSupportInfo {
  if (typeof MediaRecorder === "undefined") {
    return {
      mediaRecorderSupported: false,
      webmSupported: false,
      mp4Supported: false,
      preferredMimeType: null,
    };
  }
  const webmVp9 = MediaRecorder.isTypeSupported("video/webm;codecs=vp9");
  const webm = webmVp9 || MediaRecorder.isTypeSupported("video/webm");
  const mp4 =
    MediaRecorder.isTypeSupported("video/mp4;codecs=avc1") ||
    MediaRecorder.isTypeSupported("video/mp4");

  const preferredMimeType = webmVp9
    ? "video/webm;codecs=vp9"
    : webm
      ? "video/webm"
      : mp4
        ? "video/mp4"
        : null;

  return {
    mediaRecorderSupported: true,
    webmSupported: webm,
    mp4Supported: mp4,
    preferredMimeType,
  };
}

/**
 * Records a short motion clip or boomerang from a live HTMLVideoElement using a mirrored canvas stream.
 */
export async function recordMotionClipFromVideo(params: {
  video: HTMLVideoElement;
  durationMs: number;
  width: number;
  height: number;
  mirror: boolean;
  filter?: PhotoFilterConfig;
  boomerang: boolean;
  signal?: AbortSignal;
}): Promise<{ blob: Blob; mimeType: string; extension: "webm" | "mp4" }> {
  params.signal?.throwIfAborted();
  const support = detectVideoCaptureSupport();
  if (!support.mediaRecorderSupported || !support.preferredMimeType) {
    throw new Error(
      "Video recording is not supported in this browser. Use GIF capture instead.",
    );
  }

  const canvas = document.createElement("canvas");
  canvas.width = params.width;
  canvas.height = params.height;
  const filtered = !isNeutralFilterConfig(params.filter);
  const ctx = canvas.getContext("2d", { willReadFrequently: filtered });
  if (!ctx || typeof canvas.captureStream !== "function") {
    throw new Error("Canvas stream capture unavailable in this browser.");
  }

  const stream = canvas.captureStream(24);
  let recorder: MediaRecorder;
  try {
    recorder = new MediaRecorder(stream, {
      mimeType: support.preferredMimeType,
      videoBitsPerSecond: 2_500_000,
    });
  } catch (error) {
    stream.getTracks().forEach((track) => track.stop());
    throw error;
  }

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };

  let rafId = 0;
  let stopped = false;

  let lastFrame = -100;
  const drawLoop = (now: number) => {
    if (stopped) return;
    rafId = requestAnimationFrame(drawLoop);
    if (now - lastFrame < 1000 / 24) return;
    lastFrame = now;
    ctx.save();
    ctx.clearRect(0, 0, params.width, params.height);
    setFrameBlur(ctx, params.filter);
    if (params.mirror) {
      ctx.translate(params.width, 0);
      ctx.scale(-1, 1);
    }
    const vw = params.video.videoWidth || params.width;
    const vh = params.video.videoHeight || params.height;
    const scale = Math.max(params.width / vw, params.height / vh);
    const dw = vw * scale;
    const dh = vh * scale;
    ctx.drawImage(
      params.video,
      (params.width - dw) / 2,
      (params.height - dh) / 2,
      dw,
      dh,
    );
    ctx.restore();
    if (filtered) ctx.putImageData(readFilteredFrame(ctx, params.filter), 0, 0);
  };

  return new Promise((resolve, reject) => {
    let stopTimer: ReturnType<typeof setTimeout> | undefined;
    const cleanup = () => {
      stopped = true;
      clearTimeout(stopTimer);
      cancelAnimationFrame(rafId);
      stream.getTracks().forEach((t) => t.stop());
      params.signal?.removeEventListener("abort", onAbort);
    };
    const onAbort = () => {
      if (recorder.state !== "inactive") recorder.stop();
      cleanup();
      reject(new DOMException("Cancelled", "AbortError"));
    };
    params.signal?.addEventListener("abort", onAbort, { once: true });

    recorder.onerror = () => {
      cleanup();
      reject(new Error("Video recording failed."));
    };
    recorder.onstop = () => {
      cleanup();
      const mimeType = recorder.mimeType || support.preferredMimeType!;
      const extension = mimeType.includes("mp4") ? "mp4" : "webm";
      const blob = new Blob(chunks, { type: mimeType });
      if (!blob.size) {
        reject(new Error("No video data was recorded"));
        return;
      }
      resolve({
        blob,
        mimeType,
        extension,
      });
    };

    try {
      drawLoop(performance.now());
      recorder.start(100);
      stopTimer = setTimeout(() => {
        if (recorder.state !== "inactive") recorder.stop();
      }, params.durationMs);
    } catch (error) {
      cleanup();
      reject(error);
    }
  });
}

/**
 * Generates an animated sequential transition video from captured photos.
 */
export async function exportAnimatedStripVideo(params: {
  photos: string[];
  width: number;
  height: number;
  frameDurationMs?: number;
  signal?: AbortSignal;
}): Promise<{ blob: Blob; mimeType: string; extension: "webm" | "mp4" }> {
  const support = detectVideoCaptureSupport();
  if (!support.mediaRecorderSupported || !support.preferredMimeType) {
    throw new Error(
      "Browser video encoding is unsupported here. Export as Animated GIF instead.",
    );
  }
  const images = await Promise.all(
    params.photos.map((src) => loadImageCached(src, params.signal)),
  );
  const canvas = document.createElement("canvas");
  canvas.width = params.width;
  canvas.height = params.height;
  const ctx = canvas.getContext("2d");
  if (!ctx || typeof canvas.captureStream !== "function") {
    throw new Error("Canvas stream capture unavailable.");
  }

  const stream = canvas.captureStream(24);
  const recorder = new MediaRecorder(stream, {
    mimeType: support.preferredMimeType,
    videoBitsPerSecond: 2_500_000,
  });
  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };

  const holdMs = params.frameDurationMs ?? 850;

  return new Promise((resolve, reject) => {
    let aborted = false;
    const onAbort = () => {
      aborted = true;
      if (recorder.state !== "inactive") recorder.stop();
      stream.getTracks().forEach((t) => t.stop());
      reject(new DOMException("Cancelled", "AbortError"));
    };
    params.signal?.addEventListener("abort", onAbort, { once: true });

    recorder.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      params.signal?.removeEventListener("abort", onAbort);
      if (aborted) return;
      const mimeType = support.preferredMimeType!;
      resolve({
        blob: new Blob(chunks, { type: mimeType }),
        mimeType,
        extension: mimeType.includes("mp4") ? "mp4" : "webm",
      });
    };
    recorder.onerror = () => {
      stream.getTracks().forEach((t) => t.stop());
      reject(new Error("Animated strip export failed."));
    };

    recorder.start(100);
    void (async () => {
      for (let i = 0; i < images.length; i++) {
        if (aborted) return;
        const img = images[i];
        const next = images[(i + 1) % images.length];
        const steps = 12;
        for (let s = 0; s < steps; s++) {
          if (aborted) return;
          ctx.fillStyle = "#20231f";
          ctx.fillRect(0, 0, params.width, params.height);
          const drawCover = (im: HTMLImageElement, alpha: number) => {
            ctx.save();
            ctx.globalAlpha = alpha;
            const scale = Math.max(
              params.width / (im.width || 1),
              params.height / (im.height || 1),
            );
            const dw = im.width * scale;
            const dh = im.height * scale;
            ctx.drawImage(
              im,
              (params.width - dw) / 2,
              (params.height - dh) / 2,
              dw,
              dh,
            );
            ctx.restore();
          };
          const fadePhase = s >= steps - 4 ? (s - (steps - 4) + 1) / 4 : 0;
          drawCover(img, 1 - fadePhase);
          if (fadePhase > 0) drawCover(next, fadePhase);
          await new Promise((r) => setTimeout(r, Math.round(holdMs / steps)));
        }
      }
      if (recorder.state !== "inactive") recorder.stop();
    })();
  });
}
