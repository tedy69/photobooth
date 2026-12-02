import StripPreview from "@/components/strip-preview";
import { toLegacyTemplate } from "@/lib/templates";
import { samplePhotos } from "@/lib/session";
import { templatePreviews } from "@/lib/template-previews";
import type { StudioTemplate } from "@/types/studio";

export default function TemplateArtwork({
  template,
}: {
  template: StudioTemplate;
}) {
  const src = templatePreviews[template.id];
  return src ? (
    <img
      alt=""
      src={src}
      loading="lazy"
      width={template.geometry.width}
      height={template.geometry.height}
      className="template-artwork-image"
    />
  ) : (
    <StripPreview
      template={toLegacyTemplate(template)}
      studioTemplate={template}
      photos={Array.from(
        { length: template.photoCount },
        (_, i) => samplePhotos[i % samplePhotos.length],
      )}
      caption={template.name}
      footerText={template.defaultTheme.captionText}
    />
  );
}
