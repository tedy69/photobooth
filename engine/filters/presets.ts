import type { FilterPresetId, ManualAdjustments } from "@/types/studio";
import { DEFAULT_MANUAL_ADJUSTMENTS } from "@/lib/schemas";

export interface FilterPreset {
  id: FilterPresetId;
  name: string;
  category: "classic" | "analog" | "modern";
  adjustments: ManualAdjustments;
}

function preset(
  id: FilterPresetId,
  name: string,
  category: FilterPreset["category"],
  overrides: Partial<ManualAdjustments>,
): FilterPreset {
  return {
    id,
    name,
    category,
    adjustments: { ...DEFAULT_MANUAL_ADJUSTMENTS, ...overrides },
  };
}

export const FILTER_PRESETS: FilterPreset[] = [
  // Classic
  preset("original", "Original", "classic", {}),
  preset("bw", "Black & White", "classic", {
    saturation: -100,
    contrast: 12,
  }),
  preset("sepia", "Sepia", "classic", {
    saturation: -65,
    temperature: 42,
    tint: 8,
    fade: 12,
  }),
  preset("warm", "Warm", "classic", {
    temperature: 26,
    vibrance: 14,
    brightness: 4,
  }),
  preset("cool", "Cool", "classic", {
    temperature: -26,
    tint: -6,
    contrast: 6,
  }),
  preset("soft", "Soft", "classic", {
    contrast: -14,
    highlights: -10,
    shadows: 14,
    fade: 12,
    brightness: 6,
  }),
  preset("high-contrast", "High Contrast", "classic", {
    contrast: 36,
    highlights: 12,
    shadows: -16,
    sharpness: 18,
  }),

  // Analog
  preset("vintage-film", "Vintage Film", "analog", {
    temperature: 22,
    saturation: -18,
    fade: 24,
    grain: 22,
    vignette: 24,
    contrast: 8,
  }),
  preset("disposable", "Disposable Cam", "analog", {
    temperature: 14,
    tint: 10,
    contrast: 18,
    saturation: 12,
    fade: 16,
    grain: 32,
    vignette: 30,
  }),
  preset("retro-90s", "Retro 90s", "analog", {
    temperature: -8,
    tint: 14,
    saturation: 18,
    contrast: 10,
    fade: 18,
    grain: 20,
  }),
  preset("faded-film", "Faded Film", "analog", {
    saturation: -22,
    contrast: -12,
    fade: 36,
    grain: 18,
  }),
  preset("matte-film", "Matte Film", "analog", {
    contrast: -16,
    highlights: -18,
    shadows: 18,
    fade: 32,
    saturation: -12,
  }),
  preset("film-noir", "Film Noir", "analog", {
    saturation: -100,
    contrast: 42,
    shadows: -24,
    grain: 28,
    vignette: 38,
  }),
  preset("expired-film", "Expired Film", "analog", {
    tint: 26,
    temperature: -12,
    fade: 28,
    grain: 36,
    saturation: -15,
  }),
  preset("instant-camera", "Instant Camera", "analog", {
    temperature: 10,
    tint: -8,
    fade: 20,
    contrast: 14,
    vignette: 18,
    highlights: 8,
  }),
  preset("grainy-film", "Grainy Film", "analog", {
    grain: 52,
    contrast: 14,
    saturation: -16,
    fade: 14,
  }),

  // Modern
  preset("cinematic", "Cinematic", "modern", {
    temperature: -10,
    tint: -8,
    contrast: 20,
    highlights: -16,
    shadows: 12,
    vibrance: 16,
    vignette: 22,
  }),
  preset("pastel", "Pastel", "modern", {
    brightness: 10,
    contrast: -14,
    saturation: -16,
    highlights: 12,
    shadows: 18,
    fade: 16,
  }),
  preset("korean-soft", "Korean Soft", "modern", {
    brightness: 12,
    exposure: 8,
    contrast: -10,
    saturation: -10,
    temperature: 8,
    highlights: -12,
    shadows: 20,
    fade: 10,
  }),
  preset("natural-portrait", "Natural Portrait", "modern", {
    exposure: 5,
    contrast: 6,
    vibrance: 14,
    shadows: 12,
    sharpness: 12,
  }),
  preset("golden-hour", "Golden Hour", "modern", {
    temperature: 34,
    exposure: 8,
    highlights: 10,
    vibrance: 20,
    vignette: 14,
  }),
  preset("moody", "Moody", "modern", {
    exposure: -10,
    contrast: 22,
    saturation: -24,
    temperature: -12,
    shadows: -18,
    vignette: 32,
  }),
  preset("dreamy-glow", "Dreamy Glow", "modern", {
    brightness: 10,
    contrast: -12,
    fade: 20,
    blur: 1.2,
    highlights: 16,
    temperature: 10,
  }),
];

export function getFilterPreset(id: FilterPresetId): FilterPreset {
  return FILTER_PRESETS.find((p) => p.id === id) ?? FILTER_PRESETS[0];
}
