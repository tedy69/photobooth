"use client";

import { useId, useState } from "react";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { DEFAULT_MANUAL_ADJUSTMENTS } from "@/lib/schemas";
import type { ManualAdjustments } from "@/types/studio";
import { useLanguage } from "@/hooks/use-language";
import { photoToolsCopy } from "@/lib/translations/photo-tools";
import { message } from "@/lib/translations/locale";

const groups = [
  {
    label: "light",
    sliders: [
      ["exposure", -100, 100, 1],
      ["brightness", -100, 100, 1],
      ["contrast", -100, 100, 1],
      ["highlights", -100, 100, 1],
      ["shadows", -100, 100, 1],
      ["gamma", 0.5, 2, 0.05],
    ],
  },
  {
    label: "color",
    sliders: [
      ["temperature", -100, 100, 1],
      ["tint", -100, 100, 1],
      ["saturation", -100, 100, 1],
      ["vibrance", -100, 100, 1],
    ],
  },
  {
    label: "effects",
    sliders: [
      ["fade", 0, 100, 1],
      ["grain", 0, 100, 1],
      ["vignette", 0, 100, 1],
      ["sharpness", 0, 100, 1],
      ["blur", 0, 12, 0.5],
    ],
  },
] as const;

function Adjustment({
  label,
  resetLabel,
  value,
  min,
  max,
  step,
  reset,
  onChange,
}: {
  label: string;
  resetLabel: string;
  value: number;
  min: number;
  max: number;
  step: number;
  reset: number;
  onChange: (value: number) => void;
}) {
  const inputId = useId();
  const [entry, setEntry] = useState<string | null>(null);
  return (
    <div className="adjustment-control">
      <label htmlFor={inputId}>{label}</label>
      <Input
        id={inputId}
        type="number"
        min={min}
        max={max}
        step={step}
        value={entry ?? value}
        className="adjustment-value text-right tabular-nums"
        onChange={(event) => setEntry(event.currentTarget.value)}
        onBlur={() => {
          if (entry?.trim() && Number.isFinite(Number(entry))) {
            const snapped =
              min + Math.round((Number(entry) - min) / step) * step;
            const next = Math.max(min, Math.min(max, snapped));
            if (next !== value) onChange(next);
          }
          setEntry(null);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            event.currentTarget.blur();
          }
        }}
      />
      <Slider
        className="adjustment-slider h-7"
        aria-label={label}
        min={min}
        max={max}
        step={step}
        value={[value]}
        onValueChange={([next]) => onChange(next)}
        onDoubleClick={() => onChange(reset)}
      />
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="adjustment-reset"
        aria-label={resetLabel}
        disabled={value === reset}
        onClick={() => onChange(reset)}
      >
        <RotateCcw aria-hidden="true" />
      </Button>
    </div>
  );
}

export default function PhotoAdjustments({
  values,
  onChange,
}: {
  values: ManualAdjustments;
  onChange: (key: keyof ManualAdjustments, value: number) => void;
}) {
  const { language } = useLanguage();
  const copy = photoToolsCopy[language];
  return groups.map(({ label, sliders }) => (
    <fieldset className="adjustment-group" key={label}>
      <legend>{copy[label]}</legend>
      {sliders.map(([key, min, max, step]) => (
        <Adjustment
          key={key}
          label={copy[key]}
          resetLabel={message(copy.reset, { adjustment: language === "en" ? copy[key].toLowerCase() : copy[key] })}
          min={min}
          max={max}
          step={step}
          value={values[key]}
          reset={DEFAULT_MANUAL_ADJUSTMENTS[key]}
          onChange={(value) => onChange(key, value)}
        />
      ))}
    </fieldset>
  ));
}
