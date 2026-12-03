import type { ManualAdjustments, PhotoFilterConfig } from "@/types/studio";
import { DEFAULT_MANUAL_ADJUSTMENTS } from "@/lib/schemas";

export function isNeutralFilterConfig(config?: PhotoFilterConfig): boolean {
  if (!config) return true;
  const a = config.adjustments;
  return (
    config.presetId === "original" &&
    a.brightness === 0 &&
    a.contrast === 0 &&
    a.saturation === 0 &&
    a.exposure === 0 &&
    a.temperature === 0 &&
    a.tint === 0 &&
    a.highlights === 0 &&
    a.shadows === 0 &&
    a.vibrance === 0 &&
    a.gamma === 1 &&
    a.fade === 0 &&
    a.grain === 0 &&
    a.vignette === 0 &&
    a.sharpness === 0 &&
    a.blur === 0
  );
}

/**
 * Generates an approximate CSS filter string for fast live camera preview.
 * Note: Final composition rendering & export always run the deterministic pixel pipeline below.
 */
export function filterConfigToCss(config?: PhotoFilterConfig): string {
  if (!config || isNeutralFilterConfig(config)) return "none";
  const a = config.adjustments;
  const parts: string[] = [];
  const brightness = 1 + a.brightness / 100 + a.exposure / 150;
  if (Math.abs(brightness - 1) > 0.01) {
    parts.push(`brightness(${Math.max(0.2, brightness).toFixed(2)})`);
  }
  const contrast = 1 + a.contrast / 100 - a.fade / 250;
  if (Math.abs(contrast - 1) > 0.01) {
    parts.push(`contrast(${Math.max(0.2, contrast).toFixed(2)})`);
  }
  const saturate = Math.max(0, 1 + (a.saturation + a.vibrance * 0.5) / 100);
  if (Math.abs(saturate - 1) > 0.01) {
    parts.push(`saturate(${saturate.toFixed(2)})`);
  }
  if (a.temperature > 12) {
    parts.push(`sepia(${Math.min(0.65, a.temperature / 140).toFixed(2)})`);
  }
  if (a.tint !== 0) {
    parts.push(`hue-rotate(${Math.round(a.tint * 0.45)}deg)`);
  }
  if (a.blur > 0.1) {
    parts.push(`blur(${a.blur.toFixed(1)}px)`);
  }
  return parts.length ? parts.join(" ") : "none";
}

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v | 0;
}

/**
 * Deterministic pixel-level filter & adjustment processor shared by interactive canvas & export.
 * Non-destructive: reads from source image and writes to a fresh canvas.
 */
export function applyAdjustmentsToImageData(
  imageData: ImageData,
  adjustments: ManualAdjustments,
  seed = 1337,
): ImageData {
  const { data, width, height } = imageData;
  const len = data.length;

  const brightnessOffset = adjustments.brightness * 1.25;
  const exposureMult = Math.pow(2, adjustments.exposure / 55);
  const contrastFactor = Math.pow((100 + adjustments.contrast) / 100, 2);
  const satMult = Math.max(0, 1 + adjustments.saturation / 100);
  const vibranceAmt = adjustments.vibrance / 100;
  const tempShift = adjustments.temperature * 0.6;
  const tintShift = adjustments.tint * 0.45;
  const highlightsAmt = adjustments.highlights / 100;
  const shadowsAmt = adjustments.shadows / 100;
  const invGamma = 1 / Math.max(0.4, Math.min(2.5, adjustments.gamma || 1));
  const fadeLift = adjustments.fade * 0.55;
  const grainStrength = adjustments.grain * 0.55;
  const vignetteAmt = adjustments.vignette / 100;

  // Deterministic PRNG (xorshift32) for consistent grain between preview and export
  let rng = seed >>> 0 || 1;
  const nextRand = () => {
    rng ^= rng << 13;
    rng ^= rng >>> 17;
    rng ^= rng << 5;
    return ((rng >>> 0) / 0xffffffff) - 0.5;
  };

  const cx = width / 2;
  const cy = height / 2;
  const maxDistSq = cx * cx + cy * cy || 1;

  for (let i = 0; i < len; i += 4) {
    if (data[i + 3] === 0) continue;
    let r = data[i];
    let g = data[i + 1];
    let b = data[i + 2];

    // Exposure & Brightness
    if (exposureMult !== 1 || brightnessOffset !== 0) {
      r = r * exposureMult + brightnessOffset;
      g = g * exposureMult + brightnessOffset;
      b = b * exposureMult + brightnessOffset;
    }

    // Gamma
    if (invGamma !== 1) {
      r = 255 * Math.pow(Math.max(0, r) / 255, invGamma);
      g = 255 * Math.pow(Math.max(0, g) / 255, invGamma);
      b = 255 * Math.pow(Math.max(0, b) / 255, invGamma);
    }

    // Highlights & Shadows
    if (highlightsAmt !== 0 || shadowsAmt !== 0) {
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      if (shadowsAmt !== 0) {
        const shadowWeight = Math.pow(1 - Math.min(1, lum), 1.6);
        const shift = shadowsAmt * 65 * shadowWeight;
        r += shift;
        g += shift;
        b += shift;
      }
      if (highlightsAmt !== 0) {
        const hiWeight = Math.pow(Math.min(1, lum), 1.6);
        const shift = highlightsAmt * 65 * hiWeight;
        r += shift;
        g += shift;
        b += shift;
      }
    }

    // Contrast
    if (contrastFactor !== 1) {
      r = (r - 128) * contrastFactor + 128;
      g = (g - 128) * contrastFactor + 128;
      b = (b - 128) * contrastFactor + 128;
    }

    // Temperature (warm = +R/-B) and Tint (+G/-R-B)
    if (tempShift !== 0 || tintShift !== 0) {
      r += tempShift - tintShift * 0.25;
      g += tintShift * 0.6;
      b -= tempShift + tintShift * 0.25;
    }

    // Saturation & Vibrance
    if (satMult !== 1 || vibranceAmt !== 0) {
      const gray = 0.299 * r + 0.587 * g + 0.114 * b;
      let effSat = satMult;
      if (vibranceAmt !== 0) {
        const maxC = Math.max(r, g, b);
        const minC = Math.min(r, g, b);
        const curSat = maxC > 0 ? (maxC - minC) / 255 : 0;
        effSat *= 1 + vibranceAmt * (1 - curSat);
      }
      r = gray + (r - gray) * effSat;
      g = gray + (g - gray) * effSat;
      b = gray + (b - gray) * effSat;
    }

    // Film Fade (lift blacks)
    if (fadeLift > 0) {
      r = r * (1 - fadeLift / 255) + fadeLift;
      g = g * (1 - fadeLift / 255) + fadeLift;
      b = b * (1 - fadeLift / 255) + fadeLift;
    }

    // Grain
    if (grainStrength > 0) {
      const n = nextRand() * grainStrength;
      r += n;
      g += n;
      b += n;
    }

    // Vignette
    if (vignetteAmt > 0) {
      const pixelIdx = i >> 2;
      const px = pixelIdx % width;
      const py = (pixelIdx / width) | 0;
      const dx = px - cx;
      const dy = py - cy;
      const ratio = (dx * dx + dy * dy) / maxDistSq;
      const falloff = Math.max(0.15, 1 - vignetteAmt * ratio * 0.85);
      r *= falloff;
      g *= falloff;
      b *= falloff;
    }

    data[i] = clampByte(r);
    data[i + 1] = clampByte(g);
    data[i + 2] = clampByte(b);
  }

  // Optional 3x3 unsharp mask pass for sharpness
  if (adjustments.sharpness > 2 && width > 2 && height > 2) {
    const amount = (adjustments.sharpness / 100) * 0.85;
    const copy = new Uint8ClampedArray(data);
    const stride = width * 4;
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const idx = y * stride + x * 4;
        if (copy[idx + 3] === 0) continue;
        for (let c = 0; c < 3; c++) {
          const center = copy[idx + c];
          const contrast =
            ((center - copy[idx - 4 + c]) * copy[idx - 1] +
              (center - copy[idx + 4 + c]) * copy[idx + 7] +
              (center - copy[idx - stride + c]) * copy[idx - stride + 3] +
              (center - copy[idx + stride + c]) * copy[idx + stride + 3]) /
            1020;
          data[idx + c] = clampByte(center + contrast * amount);
        }
      }
    }
  }

  return imageData;
}

export function readFilteredFrame(ctx: CanvasRenderingContext2D, config?: PhotoFilterConfig) {
  const image = ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height);
  return config && !isNeutralFilterConfig(config)
    ? applyAdjustmentsToImageData(image, { ...DEFAULT_MANUAL_ADJUSTMENTS, ...config.adjustments })
    : image;
}

export function setFrameBlur(ctx: CanvasRenderingContext2D, config?: PhotoFilterConfig) {
  const blur = (config?.adjustments.blur ?? 0) * Math.max(ctx.canvas.width, ctx.canvas.height) / 960;
  if (blur > 0) ctx.filter = `blur(${blur}px)`;
}

export function renderFilteredImageToCanvas(
  source: HTMLImageElement | HTMLCanvasElement,
  config: PhotoFilterConfig,
  maxDimension = 1600,
): HTMLCanvasElement {
  const srcW =
    source instanceof HTMLImageElement
      ? source.naturalWidth || source.width
      : source.width;
  const srcH =
    source instanceof HTMLImageElement
      ? source.naturalHeight || source.height
      : source.height;
  const scale = Math.min(1, maxDimension / Math.max(srcW || 1, srcH || 1));
  const width = Math.max(1, Math.round(srcW * scale));
  const height = Math.max(1, Math.round(srcH * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return canvas;

  setFrameBlur(ctx, config);
  ctx.drawImage(source, 0, 0, width, height);
  ctx.filter = "none";

  if (!isNeutralFilterConfig(config)) {
    ctx.putImageData(readFilteredFrame(ctx, config), 0, 0);
  }
  return canvas;
}

export function hashFilterConfig(config: PhotoFilterConfig): string {
  const a = config.adjustments;
  return [
    config.presetId,
    a.brightness,
    a.contrast,
    a.saturation,
    a.exposure,
    a.temperature,
    a.tint,
    a.highlights,
    a.shadows,
    a.vibrance,
    a.gamma,
    a.fade,
    a.grain,
    a.vignette,
    a.sharpness,
    a.blur,
  ].join(":");
}
