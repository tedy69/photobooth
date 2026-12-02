"use client";

import { useId, useState } from "react";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { DEFAULT_MANUAL_ADJUSTMENTS } from "@/lib/schemas";
import type { ManualAdjustments } from "@/types/studio";

const groups = [
  {
    label: "Light",
    sliders: [
      ["exposure", "Exposure", -100, 100, 1],
      ["brightness", "Brightness", -100, 100, 1],
      ["contrast", "Contrast", -100, 100, 1],
      ["highlights", "Highlights", -100, 100, 1],
      ["shadows", "Shadows", -100, 100, 1],
    ],
  },
  {
    label: "Color",
    sliders: [
      ["temperature", "Temperature", -100, 100, 1],
      ["tint", "Tint", -100, 100, 1],
      ["saturation", "Saturation", -100, 100, 1],
      ["vibrance", "Vibrance", -100, 100, 1],
    ],
  },
  {
    label: "Effects",
    sliders: [
      ["fade", "Film fade", 0, 100, 1],
      ["grain", "Film grain", 0, 100, 1],
      ["vignette", "Vignette", 0, 100, 1],
      ["sharpness", "Sharpness", 0, 100, 1],
      ["blur", "Blur", 0, 12, 0.5],
    ],
  },
] as const;

function Adjustment({
  label,
  value,
  min,
  max,
  step,
  reset,
  onChange,
}: {
  label: string;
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
        aria-label={`Reset ${label.toLowerCase()}`}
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
  return groups.map(({ label, sliders }) => (
    <fieldset className="adjustment-group" key={label}>
      <legend>{label}</legend>
      {sliders.map(([key, name, min, max, step]) => (
        <Adjustment
          key={key}
          label={name}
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
