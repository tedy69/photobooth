"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import ColorPicker from "@/components/editor/color-picker";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import {
  PersonSegmenter,
  personModelVersion,
  SegmentationError,
} from "@/engine/segmentation/person-segmenter";
import { originalPhotoSource } from "@/engine/segmentation/photo-sources";
import { useLanguage } from "@/hooks/use-language";
import { getSegmentationCopy } from "@/lib/translations/segmentation";
import { PHOTO_IMPORT_ACCEPT } from "@/lib/import-utils";
import type {
  PhotoSegmentationConfig,
  PhotoSlot,
  StudioDocument,
} from "@/types/studio";

const modes = ["transparent", "blur", "solid", "gradient", "image"] as const;
const defaults = {
  mode: "transparent",
  color: "#f5f3ec",
  secondaryColor: "#dbeafe",
  feather: 4,
  blurAmount: 16,
} as const;
type Settings = Pick<
  PhotoSegmentationConfig,
  | "mode"
  | "color"
  | "secondaryColor"
  | "feather"
  | "blurAmount"
  | "backgroundSrc"
>;
type Status =
  | "loading"
  | "starting"
  | "processing"
  | "done"
  | "cancelled"
  | "unsupported"
  | "noPerson"
  | "failed"
  | "invalidImage";
const states = {
  "loading-model": "loading",
  initializing: "starting",
  processing: "processing",
} as const;

export default function SegmentationPanel({
  photos,
  onChange,
  comparing,
  onCompare,
}: {
  photos: PhotoSlot[];
  onChange: (updater: (previous: StudioDocument) => StudioDocument) => void;
  comparing: boolean;
  onCompare: (photoIds: string[]) => void;
}) {
  const { language } = useLanguage();
  const copy = getSegmentationCopy(language);
  const format = new Intl.NumberFormat(language);
  const [target, setTarget] = useState("");
  const [draft, setDraft] = useState<Partial<Settings>>({});
  const [status, setStatus] = useState<Status>();
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const operation = useRef<AbortController | null>(null);
  const segmenter = useRef<PersonSegmenter | null>(null);
  const uploadSequence = useRef(0);
  useEffect(
    () => () => {
      operation.current?.abort();
      segmenter.current?.dispose();
      onCompare([]);
    },
    [onCompare],
  );

  const photo = photos.find((entry) => entry.id === target) ?? photos[0];
  if (!photo) return null;
  const targets = target === "all" ? photos : [photo];
  const settings = { ...defaults, ...photo.segmentation, ...draft };
  const patchSettings = (value: Partial<Settings>) =>
    setDraft((current) => ({ ...current, ...value }));
  const hasEffects = targets.some((entry) => entry.segmentation);

  function chooseTarget(value: string) {
    operation.current?.abort();
    uploadSequence.current++;
    setUploading(false);
    setTarget(value);
    setDraft({});
    setStatus(undefined);
    onCompare([]);
  }

  async function uploadBackground(file: File) {
    const sequence = ++uploadSequence.current;
    setUploading(true);
    try {
      const { processImportedPhotoFile } = await import("@/lib/import-utils");
      const image = await processImportedPhotoFile(file, 1600);
      if (sequence === uploadSequence.current) {
        patchSettings({ backgroundSrc: image.src });
        setStatus(undefined);
      }
    } catch {
      if (sequence === uploadSequence.current) setStatus("invalidImage");
    } finally {
      if (sequence === uploadSequence.current) setUploading(false);
    }
  }

  async function apply() {
    const controller = new AbortController();
    operation.current?.abort();
    operation.current = controller;
    setBusy(true);
    setStatus("starting");
    onCompare([]);
    const results = new Map<
      string,
      { src: string; segmentation: PhotoSegmentationConfig }
    >();
    try {
      const { applyPersonBackground } = await import(
        "@/engine/segmentation/background-removal"
      );
      const model = (segmenter.current ??= new PersonSegmenter());
      for (const entry of targets) {
        controller.signal.throwIfAborted();
        const originalSrc = originalPhotoSource(entry);
        const config: PhotoSegmentationConfig = {
          enabled: true,
          mode: settings.mode,
          color: settings.color,
          secondaryColor: settings.secondaryColor,
          feather: settings.feather,
          blurAmount: settings.blurAmount,
          backgroundSrc:
            settings.mode === "image" ? settings.backgroundSrc : undefined,
          originalSrc,
          maskAssetId:
            entry.segmentation?.modelVersion === personModelVersion
              ? entry.segmentation.maskAssetId
              : undefined,
          modelVersion: personModelVersion,
        };
        const result = await applyPersonBackground({
          originalSrc,
          config,
          segmenter: model,
          signal: controller.signal,
          report: (stage) => setStatus(states[stage]),
        });
        results.set(entry.id, {
          src: result.dataUrl,
          segmentation: { ...config, maskAssetId: result.maskSrc },
        });
      }
      controller.signal.throwIfAborted();
      onChange((previous) => {
        const stale = targets.some(
          (entry) =>
            previous.photos.find((current) => current.id === entry.id)?.src !==
            entry.src,
        );
        if (stale) return previous;
        return {
          ...previous,
          photos: previous.photos.map((entry) => ({
            ...entry,
            ...results.get(entry.id),
          })),
        };
      });
      setDraft({});
      setStatus("done");
    } catch (error) {
      if (controller.signal.aborted) return;
      setStatus(
        error instanceof SegmentationError && error.reason === "unsupported"
          ? "unsupported"
          : error instanceof SegmentationError && error.reason === "no-person"
            ? "noPerson"
            : "failed",
      );
    } finally {
      if (operation.current === controller) {
        operation.current = null;
        setBusy(false);
      }
    }
  }

  function cancel() {
    operation.current?.abort();
    setStatus("cancelled");
  }

  function restore() {
    operation.current?.abort();
    const ids = new Set(targets.map((entry) => entry.id));
    onChange((previous) => ({
      ...previous,
      photos: previous.photos.map((entry) =>
        ids.has(entry.id)
          ? {
              ...entry,
              src: originalPhotoSource(entry),
              segmentation: undefined,
            }
          : entry,
      ),
    }));
    onCompare([]);
    setDraft({});
    setStatus(undefined);
  }

  return (
    <Accordion type="single" collapsible className="subtool-group">
      <AccordionItem value="segmentation">
        <AccordionTrigger>{copy.title}</AccordionTrigger>
        <AccordionContent>
          <div className="grid gap-3 pt-1">
            <p className="quiet-note">{copy.help}</p>
            <label className="grid gap-1.5 text-sm">
              {copy.target}
              <Select
                value={target === "all" ? "all" : photo.id}
                onValueChange={chooseTarget}
              >
                <SelectTrigger aria-label={copy.target} className="h-11 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="z-[80]">
                  {photos.map((entry, index) => (
                    <SelectItem key={entry.id} value={entry.id}>
                      {copy.photo.replace("{number}", format.format(index + 1))}
                    </SelectItem>
                  ))}
                  {photos.length > 1 && (
                    <SelectItem value="all">{copy.all}</SelectItem>
                  )}
                </SelectContent>
              </Select>
            </label>
            <label className="grid gap-1.5 text-sm">
              {copy.replacement}
              <Select
                value={settings.mode}
                disabled={busy}
                onValueChange={(mode: Settings["mode"]) =>
                  patchSettings({ mode })
                }
              >
                <SelectTrigger
                  aria-label={copy.replacement}
                  className="h-11 w-full"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="z-[80]">
                  {modes.map((mode) => (
                    <SelectItem key={mode} value={mode}>
                      {copy[mode]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </label>
            {(settings.mode === "solid" || settings.mode === "gradient") && (
              <ColorPicker label={copy.color} value={settings.color ?? defaults.color} resetValue={defaults.color}
                opacity disabled={busy} onChange={(color) => patchSettings({ color })} />
            )}
            {settings.mode === "gradient" && (
              <ColorPicker label={copy.endColor} value={settings.secondaryColor ?? defaults.secondaryColor}
                resetValue={defaults.secondaryColor} opacity disabled={busy}
                onChange={(secondaryColor) => patchSettings({ secondaryColor })} />
            )}
            {settings.mode === "image" && (
              <label className="upload-inline-label">
                {copy.imageFile}
                <input
                  type="file"
                  accept={PHOTO_IMPORT_ACCEPT}
                  disabled={busy || uploading}
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = "";
                    if (file) void uploadBackground(file);
                  }}
                />
              </label>
            )}
            {settings.mode === "blur" && (
              <div className="grid gap-1 text-sm">
                <span>
                  {copy.blurAmount} ·{" "}
                  {format.format(settings.blurAmount ?? defaults.blurAmount)}
                </span>
                <Slider
                  aria-label={copy.blurAmount}
                  min={0}
                  max={40}
                  disabled={busy}
                  value={[settings.blurAmount ?? defaults.blurAmount]}
                  onValueChange={([blurAmount]) =>
                    patchSettings({ blurAmount })
                  }
                />
              </div>
            )}
            <div className="grid gap-1 text-sm">
              <span>
                {copy.feather} ·{" "}
                {format.format(settings.feather ?? defaults.feather)}
              </span>
              <Slider
                aria-label={copy.feather}
                min={0}
                max={20}
                disabled={busy}
                value={[settings.feather ?? defaults.feather]}
                onValueChange={([feather]) => patchSettings({ feather })}
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                onClick={() => void apply()}
                disabled={
                  busy ||
                  uploading ||
                  (settings.mode === "image" && !settings.backgroundSrc)
                }
              >
                {copy.apply}
              </Button>
              {busy && (
                <Button type="button" variant="outline" onClick={cancel}>
                  {copy.cancel}
                </Button>
              )}
              {hasEffects && (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    aria-pressed={comparing}
                    disabled={busy}
                    onClick={() =>
                      onCompare(
                        comparing ? [] : targets.map((entry) => entry.id),
                      )
                    }
                  >
                    {comparing ? copy.edited : copy.original}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={restore}
                    disabled={busy}
                  >
                    {copy.restore}
                  </Button>
                </>
              )}
            </div>
            <p className="quiet-note" role="status">
              {status ? copy[status] : ""}
            </p>
          </div>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}
