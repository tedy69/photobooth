"use client";
import { getStudioTemplate } from "@/engine/composition/templates";
import { backgrounds } from "@/lib/backgrounds";
import type { Template } from "./template-selector";
import type { StudioTemplate } from "@/types/studio";

export default function StripPreview({
  template,
  studioTemplate,
  photos,
  caption,
  footerText = "Photo Booth",
}: {
  template: Template;
  studioTemplate?: StudioTemplate;
  photos: string[];
  caption: string;
  footerText?: string;
}) {
  const resolved = studioTemplate ?? getStudioTemplate(template.id);
  const geometry = resolved.geometry;
  const bg = backgrounds.find(
    (b) => b.id === resolved.defaultTheme.backgroundId,
  );
  const bgCss = bg?.preview || "#ffffff";
  const captionColor = resolved.defaultTheme.captionColor || "#20231f";

  return (
    <div
      className="strip-preview"
      style={{
        aspectRatio: resolved.aspectRatio,
        background: bgCss,
        color: captionColor,
      }}
      aria-label={caption}
    >
      {geometry.slots.map((slot, i) => (
        <div
          key={slot.id}
          className="preview-slot"
          style={{
            left: `${(slot.x / geometry.width) * 100}%`,
            top: `${(slot.y / geometry.height) * 100}%`,
            width: `${(slot.width / geometry.width) * 100}%`,
            height: `${(slot.height / geometry.height) * 100}%`,
            borderRadius: slot.borderRadius
              ? `${Math.min(10, slot.borderRadius / 3)}px`
              : undefined,
          }}
        >
          {photos[i] ? (
            <img src={photos[i]} alt={`${caption} ${i + 1}`} />
          ) : (
            <span>{String(i + 1).padStart(2, "0")}</span>
          )}
        </div>
      ))}
      {footerText && (
        <span className="strip-caption" style={{ color: captionColor }}>
          {footerText}
        </span>
      )}
    </div>
  );
}
