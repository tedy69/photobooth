"use client";

import { useEffect, useEffectEvent, useId, useState } from "react";
import { ColorArea } from "react-aria-components/ColorArea";
import { ColorThumb } from "react-aria-components/ColorThumb";
import { I18nProvider } from "react-aria-components/I18nProvider";
import { parseColor, type Color } from "react-aria-components/ColorPicker";
import { Popover } from "radix-ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { useLanguage } from "@/hooks/use-language";
import { getColorCopy } from "@/lib/translations/color";

const palette = ["#ffffff", "#f5f3ec", "#20231f", "#7837e6", "#dbeafe", "#fce7f3", "#d3eddf", "#e7bb8c"];
const recentKey = "photobooth.editor.recent-colors";
type Eyedropper = new () => { open: () => Promise<{ sRGBHex: string }> };

function parse(value: string) {
  try {
    return parseColor(value === "transparent" ? "#00000000" : value.trim());
  } catch {
    return undefined;
  }
}

function hex(color: Color, opacity: boolean) {
  return color.toString(opacity && color.getChannelValue("alpha") < 1 ? "hexa" : "hex");
}

function storedColors() {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(recentKey) ?? "[]");
    return Array.isArray(saved) ? saved.filter((value): value is string => typeof value === "string" && Boolean(parse(value))).slice(0, 8) : [];
  } catch {
    return [];
  }
}

export default function ColorPicker({
  label, value, resetValue = "#ffffff", opacity = false, disabled = false, onChange, onPreview,
}: {
  label: string;
  value: string;
  resetValue?: string;
  opacity?: boolean;
  disabled?: boolean;
  onChange: (value: string) => void;
  onPreview?: (value: string | null) => void;
}) {
  const { language } = useLanguage();
  const copy = getColorCopy(language);
  const errorId = useId();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState(value);
  const [draft, setDraft] = useState(() => parse(value) ?? parseColor("#ffffff"));
  const [recent, setRecent] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);
  const clearPreview = useEffectEvent(() => onPreview?.(null));
  useEffect(() => () => clearPreview(), []);
  const invalid = open && !parse(input);
  const color = draft.toFormat("hsb");
  const opaque = color.withChannelValue("alpha", 1);
  const eyedropper = open ? (window as Window & { EyeDropper?: Eyedropper }).EyeDropper : undefined;

  function toggle(next: boolean) {
    if (next) {
      const current = parse(value) ?? parseColor("#ffffff");
      setDraft(current);
      setInput(hex(current, opacity));
      setRecent(storedColors());
      setCopied(false);
    } else onPreview?.(null);
    setOpen(next);
  }

  function update(next: Color, source = hex(next, opacity)) {
    setDraft(next);
    setInput(source);
    setCopied(false);
    onPreview?.(hex(next, opacity));
  }

  function apply() {
    const next = parse(input);
    if (!next) return;
    const selected = hex(next, opacity);
    try {
      localStorage.setItem(recentKey, JSON.stringify([selected, ...storedColors().filter((item) => item !== selected)].slice(0, 8)));
    } catch { /* The chooser also works with storage disabled. */ }
    if (selected !== value) onChange(selected);
    toggle(false);
  }

  async function sampleScreen() {
    if (!eyedropper) return;
    try {
      update(parseColor((await new eyedropper().open()).sRGBHex));
    } catch { /* An Escape key press cancels the platform picker. */ }
  }

  async function copyHex() {
    try {
      await navigator.clipboard.writeText(hex(draft, opacity));
      setCopied(true);
    } catch { /* The HEX field remains selectable. */ }
  }

  function swatches(values: string[]) {
    return values.map((item) => (
      <Button key={item} type="button" size="icon" variant="outline" title={item} aria-label={item}
        className="size-8 min-w-8 p-1" onClick={() => update(parseColor(item))}>
        <span aria-hidden="true" className="size-full rounded-sm border border-border" style={{ backgroundColor: item }} />
      </Button>
    ));
  }

  return (
    <Popover.Root open={open} onOpenChange={toggle}>
      <Popover.Trigger asChild>
        <Button type="button" variant="outline" className="h-auto min-h-11 w-full justify-start whitespace-normal text-left" disabled={disabled}>
          <span aria-hidden="true" className="size-5 shrink-0 rounded-sm border border-border" style={{ backgroundColor: value }} />
          <span>{label}</span>
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content aria-label={label} sideOffset={6} align="start" collisionPadding={12}
          className="z-[90] grid max-h-[min(70dvh,var(--radix-popover-content-available-height))] w-[min(20rem,calc(100vw-1.5rem))] gap-3 overflow-y-auto overscroll-contain rounded-xl border border-border bg-popover p-4 text-sm text-popover-foreground shadow-lg">
          <I18nProvider locale={language}>
          <ColorArea aria-label={copy.area} colorSpace="hsb" xChannel="saturation" yChannel="brightness"
            value={opaque} onChange={(value) => update(value.withChannelValue("alpha", color.getChannelValue("alpha")))}
            className="relative h-28 touch-none rounded-md border border-border">
            <ColorThumb className="size-5 rounded-full border-2 border-white shadow outline-offset-2 data-[focus-visible]:outline-2 data-[focus-visible]:outline-ring" />
          </ColorArea>
          </I18nProvider>
          <div className="grid gap-1">
            <span>{copy.hue}</span>
            <Slider aria-label={copy.hue} value={[color.getChannelValue("hue")]} max={359}
              onValueChange={([hue]) => update(color.withChannelValue("hue", hue))} />
          </div>
          {opacity && (
            <div className="grid gap-1">
              <span>{copy.opacity}</span>
              <Slider aria-label={copy.opacity} value={[Math.round(color.getChannelValue("alpha") * 100)]}
                onValueChange={([alpha]) => update(color.withChannelValue("alpha", alpha / 100))} />
            </div>
          )}
          <label className="grid gap-1">
            HEX · RGB · HSL
            <Input value={input} aria-invalid={invalid} aria-describedby={invalid ? errorId : undefined}
              onChange={(event) => {
                const source = event.target.value;
                const next = parse(source);
                if (next) update(next, source);
                else setInput(source);
              }}
              onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); apply(); } }} />
          </label>
          {invalid ? <p id={errorId} role="alert">{copy.invalid}</p>
            : <p className="break-words text-xs text-muted-foreground">{opaque.toString("rgb")} · {opaque.toString("hsl")}</p>}
          <div className="grid gap-1">
            <span>{copy.swatches}</span>
            <div className="flex flex-wrap gap-1">{swatches(palette)}</div>
          </div>
          {recent.length > 0 && (
            <div className="grid gap-1">
              <span>{copy.recent}</span>
              <div className="flex flex-wrap gap-1">{swatches(recent)}</div>
            </div>
          )}
          <div className="flex flex-wrap gap-1">
            {opacity && <Button type="button" variant="ghost" size="sm" onClick={() => update(color.withChannelValue("alpha", 0))}>{copy.transparent}</Button>}
            {eyedropper && <Button type="button" variant="ghost" size="sm" onClick={() => void sampleScreen()}>{copy.eyedropper}</Button>}
            {open && navigator.clipboard && <Button type="button" variant="ghost" size="sm" onClick={() => void copyHex()}>{copy.copy}</Button>}
            <Button type="button" variant="ghost" size="sm" onClick={() => update(parse(resetValue) ?? parseColor("#ffffff"))}>{copy.reset}</Button>
          </div>
          {copied && <p role="status">{copy.copied}</p>}
          <Button type="button" onClick={apply} disabled={invalid}>{copy.apply}</Button>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
