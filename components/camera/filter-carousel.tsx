"use client";

import useEmblaCarousel from "embla-carousel-react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { FILTER_PRESETS } from "@/engine/filters/presets";
import FilterThumbnail from "@/components/shared/filter-thumbnail";
import { useLanguage } from "@/hooks/use-language";
import { filterNames, photoToolsCopy } from "@/lib/translations/photo-tools";
import type { FilterPresetId } from "@/types/studio";
import { Button } from "@/components/ui/button";

export default function FilterCarousel({
  value,
  onChange,
  label,
  disabled,
}: {
  value: FilterPresetId;
  onChange: (value: FilterPresetId) => void;
  label: string;
  disabled: boolean;
}) {
  const { language } = useLanguage();
  const copy = photoToolsCopy[language];
  const [viewport, carousel] = useEmblaCarousel({
    align: "start",
    dragFree: true,
  });
  return (
    <section className="filter-carousel" aria-label={label}>
      <div className="filter-heading">
        <span>{label}</span>
        <div>
          <Button
            size="icon"
            variant="ghost"
            className="size-11"
            aria-label={copy.previous}
            onClick={() => carousel?.scrollPrev()}
          >
            <ChevronLeft aria-hidden="true" />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            className="size-11"
            aria-label={copy.next}
            onClick={() => carousel?.scrollNext()}
          >
            <ChevronRight aria-hidden="true" />
          </Button>
        </div>
      </div>
      <div className="filter-viewport" ref={viewport}>
        <div className="filter-track">
          {FILTER_PRESETS.map((preset) => (
            <button
              type="button"
              key={preset.id}
              className="filter-chip"
              aria-pressed={value === preset.id}
              disabled={disabled}
              onClick={() => onChange(preset.id)}
            >
              <FilterThumbnail src="/samples/04.jpg" preset={preset} size={56} />
              <span>{filterNames[language][preset.id]}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
