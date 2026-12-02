import { Template } from "@/components/template-selector";
import {
  ALL_STUDIO_TEMPLATES,
  CORE_LEGACY_TEMPLATES,
} from "@/engine/composition/templates";
import type { StudioTemplate } from "@/types/studio";

export function toLegacyTemplate(studio: StudioTemplate): Template {
  return {
    id: studio.id,
    name: studio.name,
    size: studio.sizeLabel,
    aspectRatio: studio.aspectRatio,
    orientation: studio.orientation === "landscape" ? "landscape" : "portrait",
    photoCount: studio.photoCount,
    layout:
      studio.layoutType === "vertical"
        ? "vertical"
        : studio.layoutType === "single"
          ? "single"
          : "grid",
    hasBorders: true,
    flattened: true,
  };
}

/** Original 5 core layouts preserved for backwards compatibility & unit tests */
export const templates: Template[] = CORE_LEGACY_TEMPLATES.map(toLegacyTemplate);

/** Full studio template catalog (22+ built-in templates) */
export const studioTemplates: StudioTemplate[] = ALL_STUDIO_TEMPLATES;
