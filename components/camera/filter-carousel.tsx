"use client";

import useEmblaCarousel from "embla-carousel-react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { FILTER_PRESETS } from "@/engine/filters/presets";
import { filterConfigToCss } from "@/engine/filters/pipeline";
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
            aria-label="Previous filters"
            onClick={() => carousel?.scrollPrev()}
          >
            <ChevronLeft aria-hidden="true" />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            className="size-11"
            aria-label="Next filters"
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
              <img
                src="/samples/04.jpg"
                loading="lazy"
                alt=""
                width="56"
                height="56"
                style={{
                  filter: filterConfigToCss({
                    presetId: preset.id,
                    adjustments: preset.adjustments,
                  }),
                }}
              />
              <span>{preset.name}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
