"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import useEmblaCarousel from "embla-carousel-react";
import { ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import TemplateArtwork from "./template-artwork";
import type { StudioTemplate } from "@/types/studio";
import { useLanguage } from "@/hooks/use-language";
import { publicCopy, photoCountLabel } from "@/lib/translations/public";
import { templateName } from "@/lib/translations/catalog";

export default function TemplateShowcase({
  templates,
}: {
  templates: StudioTemplate[];
}) {
  const [viewport, embla] = useEmblaCarousel({ align: "start" });
  const { language } = useLanguage();
  const copy = publicCopy[language];
  const [edges, setEdges] = useState({ previous: false, next: true });
  useEffect(() => {
    if (!embla) return;
    const update = () =>
      setEdges({
        previous: embla.canScrollPrev(),
        next: embla.canScrollNext(),
      });
    embla.on("select", update).on("reInit", update);
    const timer = window.setTimeout(update, 0);
    return () => {
      window.clearTimeout(timer);
      embla.off("select", update).off("reInit", update);
    };
  }, [embla]);
  return (
    <section className="landing-section" aria-labelledby="showcase-title">
      <div className="landing-section-top">
        <div>
          <h2 id="showcase-title">{copy.showcaseTitle}</h2>
          <p>{copy.showcaseIntro}</p>
        </div>
        <div className="carousel-actions">
          <Button
            variant="outline"
            size="icon"
            className="size-11"
            disabled={!edges.previous}
            onClick={() => embla?.scrollPrev()}
            aria-label={copy.previousTemplates}
          >
            <ArrowLeft aria-hidden="true" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            className="size-11"
            disabled={!edges.next}
            onClick={() => embla?.scrollNext()}
            aria-label={copy.nextTemplates}
          >
            <ArrowRight aria-hidden="true" />
          </Button>
        </div>
      </div>
      <div className="showcase-viewport" ref={viewport}>
        <div className="showcase-track">
          {templates.map((template) => (
            <Link
              className="showcase-card"
              href={`/studio?template=${template.id}`}
              prefetch={false}
              key={template.id}
            >
              <div className="showcase-art" data-category={template.category}>
                <TemplateArtwork template={template} />
              </div>
              <div className="showcase-info">
                <div>
                  <h3>{templateName(template, language)}</h3>
                  <p>
                    {photoCountLabel(language, template.photoCount)} ·{" "}
                    {template.sizeLabel}
                  </p>
                </div>
                <ArrowUpRight aria-hidden="true" />
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
