"use client";

import { useState } from "react";
import { filterConfigToCss, isNeutralFilterConfig, renderFilteredImageToCanvas } from "@/engine/filters/pipeline";
import type { FilterPreset } from "@/engine/filters/presets";

export default function FilterThumbnail({ src, preset, size }: { src: string; preset: FilterPreset; size: number }) {
  const [preview, setPreview] = useState<{ source: string; preset: FilterPreset; rendered: string }>();
  const config = { presetId: preset.id, adjustments: preset.adjustments };
  const rendered = preview?.source === src && preview.preset === preset ? preview.rendered : undefined;
  return (
    <img src={rendered ?? src} loading="lazy" alt="" width={size} height={size}
      style={rendered ? undefined : { filter: filterConfigToCss(config) }}
      onLoad={({ currentTarget }) => {
        if (rendered || isNeutralFilterConfig(config)) return;
        try {
          const canvas = renderFilteredImageToCanvas(currentTarget, config, size * 2);
          setPreview({ source: src, preset, rendered: canvas.toDataURL("image/png") });
          canvas.width = 0;
        } catch {
          // Keep the immediate CSS preview if pixel access is unavailable.
        }
      }} />
  );
}
