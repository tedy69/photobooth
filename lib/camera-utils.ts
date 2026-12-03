export type CameraFailure =
  | "denied"
  | "missing"
  | "busy"
  | "unavailable"
  | "readiness"
  | "capture";

export type ResolutionPreset =
  | "auto"
  | "480p"
  | "720p"
  | "1080p"
  | "1440p"
  | "4k";

export interface CameraDeviceInfo {
  deviceId: string;
  label: string;
  facingGuess: "user" | "environment" | "external";
}

export interface NegotiatedResolution {
  width: number;
  height: number;
  frameRate?: number;
}

export interface CameraCapabilitiesInfo {
  zoom?: { min: number; max: number; step: number; current: number };
  exposureCompensation?: {
    min: number;
    max: number;
    step: number;
    current: number;
  };
  torchSupported: boolean;
  torchEnabled: boolean;
  focusModes: string[];
  currentFocusMode?: string;
  whiteBalanceModes: string[];
  currentWhiteBalanceMode?: string;
}

export type CameraControlPatch = Partial<{
  zoom: number;
  exposureCompensation: number;
  torch: boolean;
  focusMode: string;
  whiteBalanceMode: string;
}>;

export const RESOLUTION_CONSTRAINTS: Record<
  ResolutionPreset,
  { width: number; height: number }
> = {
  auto: { width: 1280, height: 960 },
  "480p": { width: 640, height: 480 },
  "720p": { width: 1280, height: 720 },
  "1080p": { width: 1920, height: 1080 },
  "1440p": { width: 2560, height: 1440 },
  "4k": { width: 3840, height: 2160 },
};

export function cameraFailure(error: unknown): CameraFailure {
  if (error instanceof DOMException) {
    if (["NotAllowedError", "SecurityError"].includes(error.name))
      return "denied";
    if (["NotFoundError", "OverconstrainedError"].includes(error.name))
      return "missing";
    if (["NotReadableError", "AbortError"].includes(error.name)) return "busy";
  }
  return "unavailable";
}

export function stopMediaStream(stream: MediaStream | null) {
  stream?.getTracks().forEach((track) => track.stop());
}

export function hasUsableFrame(video: HTMLVideoElement) {
  return video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0;
}

export function waitForVideoFrame(
  video: HTMLVideoElement,
  signal: AbortSignal,
  timeout = 10000,
): Promise<void> {
  return new Promise((resolve, reject) => {
    let frameId: number | undefined;
    const cleanup = () => {
      clearTimeout(timer);
      video.removeEventListener("loadeddata", check);
      video.removeEventListener("canplay", check);
      signal.removeEventListener("abort", abort);
      if (frameId !== undefined) video.cancelVideoFrameCallback?.(frameId);
    };
    const finish = () => {
      cleanup();
      resolve();
    };
    const abort = () => {
      cleanup();
      reject(new DOMException("Cancelled", "AbortError"));
    };
    const check = () => {
      if (hasUsableFrame(video)) {
        if (video.requestVideoFrameCallback) {
          if (frameId === undefined)
            frameId = video.requestVideoFrameCallback(finish);
        } else finish();
      }
    };
    const timer = setTimeout(() => {
      if (hasUsableFrame(video)) {
        finish();
        return;
      }
      cleanup();
      reject(new Error("Video readiness timeout"));
    }, timeout);
    video.addEventListener("loadeddata", check);
    video.addEventListener("canplay", check);
    signal.addEventListener("abort", abort, { once: true });
    if (signal.aborted) abort();
    else check();
  });
}

export function capturePhotoFromVideo(
  video: HTMLVideoElement,
  flipHorizontal = true,
): string {
  if (!hasUsableFrame(video)) throw new Error("No usable video frame");
  const canvas = document.createElement("canvas");
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas unavailable");
  if (flipHorizontal) {
    context.translate(canvas.width, 0);
    context.scale(-1, 1);
  }
  context.drawImage(video, 0, 0);
  const result = canvas.toDataURL("image/jpeg", 0.95);
  if (!result.startsWith("data:image/jpeg")) throw new Error("Capture failed");
  return result;
}

export async function capturePhotoBlobFromVideo(
  video: HTMLVideoElement,
  flipHorizontal = true,
): Promise<{ blob: Blob; url: string; width: number; height: number }> {
  if (!hasUsableFrame(video)) throw new Error("No usable video frame");
  const canvas = document.createElement("canvas");
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas unavailable");
  if (flipHorizontal) {
    context.translate(canvas.width, 0);
    context.scale(-1, 1);
  }
  context.drawImage(video, 0, 0);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", 0.95),
  );
  if (!blob) throw new Error("Capture failed");
  return {
    blob,
    url: URL.createObjectURL(blob),
    width: canvas.width,
    height: canvas.height,
  };
}

export function classifyCameraLabel(
  label: string,
): "user" | "environment" | "external" {
  const lower = label.toLowerCase();
  if (/back|rear|environment/.test(lower)) return "environment";
  if (/front|facetime|user|selfie/.test(lower)) return "user";
  return "external";
}

export async function enumerateVideoDevices(): Promise<CameraDeviceInfo[]> {
  if (
    typeof navigator === "undefined" ||
    !navigator.mediaDevices?.enumerateDevices
  ) {
    return [];
  }
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    return devices
      .filter((d) => d.kind === "videoinput")
      .map((d, index) => ({
        deviceId: d.deviceId,
        label: d.label || `Camera ${index + 1}`,
        facingGuess: classifyCameraLabel(d.label || ""),
      }));
  } catch {
    return [];
  }
}

export function extractTrackCapabilities(
  track: MediaStreamTrack | undefined,
): CameraCapabilitiesInfo {
  const empty: CameraCapabilitiesInfo = {
    torchSupported: false,
    torchEnabled: false,
    focusModes: [],
    whiteBalanceModes: [],
  };
  if (!track || typeof track.getCapabilities !== "function") return empty;
  try {
    const caps = track.getCapabilities() as MediaTrackCapabilities & {
      zoom?: { min: number; max: number; step: number };
      exposureCompensation?: { min: number; max: number; step: number };
      torch?: boolean;
      focusMode?: string[];
      whiteBalanceMode?: string[];
    };
    const settings = (
      typeof track.getSettings === "function" ? track.getSettings() : {}
    ) as MediaTrackSettings & {
      zoom?: number;
      exposureCompensation?: number;
      torch?: boolean;
      focusMode?: string;
      whiteBalanceMode?: string;
    };
    return {
      zoom:
        caps.zoom &&
        typeof caps.zoom.min === "number" &&
        typeof caps.zoom.max === "number"
          ? {
              min: caps.zoom.min,
              max: caps.zoom.max,
              step: caps.zoom.step || 0.1,
              current: settings.zoom ?? caps.zoom.min,
            }
          : undefined,
      exposureCompensation:
        caps.exposureCompensation &&
        typeof caps.exposureCompensation.min === "number"
          ? {
              min: caps.exposureCompensation.min,
              max: caps.exposureCompensation.max,
              step: caps.exposureCompensation.step || 0.25,
              current: settings.exposureCompensation ?? 0,
            }
          : undefined,
      torchSupported: Boolean(caps.torch),
      torchEnabled: Boolean(settings.torch),
      focusModes: Array.isArray(caps.focusMode) ? caps.focusMode : [],
      currentFocusMode: settings.focusMode,
      whiteBalanceModes: Array.isArray(caps.whiteBalanceMode)
        ? caps.whiteBalanceMode
        : [],
      currentWhiteBalanceMode: settings.whiteBalanceMode,
    };
  } catch {
    return empty;
  }
}
