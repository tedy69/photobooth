"use client";

import { Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { OptionField } from "@/components/shared/option-field";
import FilterThumbnail from "@/components/shared/filter-thumbnail";
import { FILTER_PRESETS } from "@/engine/filters/presets";
import { useLanguage } from "@/hooks/use-language";
import { message } from "@/lib/translations/locale";
import { filterNames, photoToolsCopy } from "@/lib/translations/photo-tools";
import { getSegmentationCopy } from "@/lib/translations/segmentation";
import { workspaceCopy } from "@/lib/translations/workspace";
import type { CropConfig, FilterPresetId, ManualAdjustments, PhotoSlot } from "@/types/studio";
import PhotoAdjustments from "./photo-adjustments";

export default function PhotoToolsPanel({
  tool, photos, target, selectTarget, compare, toggleCompare, applyPreset, adjust, crop,
}: {
  tool: "filters" | "photos";
  photos: PhotoSlot[];
  target: "all" | number;
  selectTarget: (value: "all" | number) => void;
  compare: boolean;
  toggleCompare: () => void;
  applyPreset: (id: FilterPresetId) => void;
  adjust: (key: keyof ManualAdjustments, value: number) => void;
  crop: (patch: Partial<CropConfig & { flipX: boolean }>) => void;
}) {
  const { language } = useLanguage();
  const copy = workspaceCopy[language];
  const labels = photoToolsCopy[language];
  const format = new Intl.NumberFormat(language, { maximumFractionDigits: 2 });
  const photo = photos[target === "all" ? 0 : target];
  const label = (index: number) => message(getSegmentationCopy(language).photo, { number: format.format(index + 1) });
  return (
    <section className="subtool-group" aria-label={tool === "filters" ? copy.filters : copy.adjustments}>
      <OptionField label={labels.target} value={String(target)}
        options={[["all", copy.allPhotos], ...photos.map((_, index) => [String(index), label(index)] as const)]}
        change={(value) => selectTarget(value === "all" ? "all" : Number(value))} />
      {tool === "filters" && (
        <>
          <div className="editor-filter-grid">
            {FILTER_PRESETS.map((preset) => (
              <Button key={preset.id} type="button" variant="ghost"
                aria-pressed={photo?.filters.presetId === preset.id} onClick={() => applyPreset(preset.id)}>
                {photo && <FilterThumbnail src={photo.src} preset={preset} size={84} />}
                <span>{filterNames[language][preset.id]}</span>
              </Button>
            ))}
          </div>
          <Button variant="secondary" className="h-11" aria-pressed={compare} onClick={toggleCompare}>
            <Eye aria-hidden="true" /> {compare ? copy.showingOriginal : copy.beforeAfter}
          </Button>
        </>
      )}
      {photo && tool === "photos" && (
        <div className="adjustments-list">
          <PhotoAdjustments values={photo.filters.adjustments} onChange={adjust} />
          <div className="grid gap-1 text-sm">
            <span>{labels.zoom} ({format.format(photo.crop.zoom)}×)</span>
            <Slider aria-label={labels.zoom} min={1} max={3} step={0.1} value={[photo.crop.zoom]}
              onValueChange={([zoom]) => crop({ zoom })} />
          </div>
          <div className="grid gap-1 text-sm">
            <span>{labels.panHorizontal}</span>
            <Slider aria-label={labels.panHorizontal} min={-1} max={1} step={0.05} value={[photo.crop.offsetX]}
              onValueChange={([offsetX]) => crop({ offsetX })} />
          </div>
          <div className="grid gap-1 text-sm">
            <span>{labels.panVertical}</span>
            <Slider aria-label={labels.panVertical} min={-1} max={1} step={0.05} value={[photo.crop.offsetY]}
              onValueChange={([offsetY]) => crop({ offsetY })} />
          </div>
          <div className="action-row">
            <Button type="button" variant="outline" aria-pressed={photo.transform.flipX}
              onClick={() => crop({ flipX: !photo.transform.flipX })}>
              {labels.flip}
            </Button>
            <Button type="button" variant="outline" onClick={() => applyPreset("original")}>
              {labels.resetFilters}
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
