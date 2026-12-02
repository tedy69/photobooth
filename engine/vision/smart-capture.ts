/**
 * Local-only capture quality & framing assistance.
 * Never collects biometric templates, never performs identity matching,
 * and never transmits video frames off-device.
 */

export interface SmartFrameAnalysis {
  meanLuminance: number; // 0-255
  lowLightWarning: boolean;
  sharpnessScore: number;
  blurWarning: boolean;
  faceCount: number;
  faceCentered: boolean;
}

interface BrowserFaceDetector {
  detect(
    image: CanvasImageSource,
  ): Promise<Array<{ boundingBox: DOMRectReadOnly }>>;
}

let cachedDetector: BrowserFaceDetector | null | undefined = undefined;

function getBrowserFaceDetector(): BrowserFaceDetector | null {
  if (cachedDetector !== undefined) return cachedDetector;
  if (typeof window !== "undefined" && "FaceDetector" in window) {
    try {
      const Ctor = (
        window as unknown as {
          FaceDetector: new (opts?: { fastMode?: boolean }) => BrowserFaceDetector;
        }
      ).FaceDetector;
      cachedDetector = new Ctor({ fastMode: true });
      return cachedDetector;
    } catch {
      cachedDetector = null;
    }
  } else {
    cachedDetector = null;
  }
  return null;
}

export async function analyzeVideoFrameLocally(
  video: HTMLVideoElement,
): Promise<SmartFrameAnalysis> {
  const sampleW = 160;
  const sampleH = 120;
  const canvas = document.createElement("canvas");
  canvas.width = sampleW;
  canvas.height = sampleH;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx || video.videoWidth <= 0 || video.videoHeight <= 0) {
    return {
      meanLuminance: 128,
      lowLightWarning: false,
      sharpnessScore: 100,
      blurWarning: false,
      faceCount: 0,
      faceCentered: false,
    };
  }
  ctx.drawImage(video, 0, 0, sampleW, sampleH);
  const { data } = ctx.getImageData(0, 0, sampleW, sampleH);

  let lumSum = 0;
  const gray = new Float32Array(sampleW * sampleH);
  for (let i = 0, p = 0; i < data.length; i += 4, p++) {
    const l = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    gray[p] = l;
    lumSum += l;
  }
  const meanLuminance = Math.round(lumSum / gray.length);

  // Laplacian variance for focus/motion blur estimation
  let lapSum = 0;
  let lapSqSum = 0;
  let count = 0;
  for (let y = 1; y < sampleH - 1; y++) {
    for (let x = 1; x < sampleW - 1; x++) {
      const idx = y * sampleW + x;
      const lap =
        gray[idx - 1] +
        gray[idx + 1] +
        gray[idx - sampleW] +
        gray[idx + sampleW] -
        4 * gray[idx];
      lapSum += lap;
      lapSqSum += lap * lap;
      count++;
    }
  }
  const meanLap = count ? lapSum / count : 0;
  const variance = count ? lapSqSum / count - meanLap * meanLap : 100;

  let faceCount = 0;
  let faceCentered = false;
  const detector = getBrowserFaceDetector();
  if (detector) {
    try {
      const faces = await detector.detect(canvas);
      faceCount = faces.length;
      if (faces.length > 0) {
        const box = faces[0].boundingBox;
        const cx = (box.x + box.width / 2) / sampleW;
        const cy = (box.y + box.height / 2) / sampleH;
        faceCentered = Math.abs(cx - 0.5) < 0.22 && Math.abs(cy - 0.48) < 0.25;
      }
    } catch {
      /* Ignore experimental FaceDetector errors */
    }
  }

  return {
    meanLuminance,
    lowLightWarning: meanLuminance < 48,
    sharpnessScore: Math.round(variance),
    blurWarning: variance < 35,
    faceCount,
    faceCentered,
  };
}
