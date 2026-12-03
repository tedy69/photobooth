"use client";

import { DragDropProvider } from "@dnd-kit/react";
import { isSortable, useSortable } from "@dnd-kit/react/sortable";
import { useId } from "react";
import { LazyMotion, domAnimation, m, useReducedMotion } from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  GripVertical,
  ImagePlus,
  RotateCcw,
} from "lucide-react";
import { useLanguage } from "@/hooks/use-language";
import { getStudioActions } from "@/lib/studio-copy";
import { Button } from "@/components/ui/button";
import type { Session } from "@/lib/session";
import { getFilterPreset } from "@/engine/filters/presets";
import { filterConfigToCss } from "@/engine/filters/pipeline";
import type { PhotoFilterConfig } from "@/types/studio";

interface FilmstripProps {
  session: Session;
  count: number;
  busy: boolean;
  filter: PhotoFilterConfig;
  reorder: (from: number, to: number) => void;
  retake: (index: number) => void;
  replace: (index: number) => void;
}

function FilmFrame({
  index,
  session,
  busy,
  filter,
  reorder,
  retake,
  replace,
}: Omit<FilmstripProps, "count"> & { index: number }) {
  const { t, copy, language } = useLanguage();
  const reducedMotion = useReducedMotion();
  const actions = getStudioActions(language);
  const src = session.photos[index];
  const capturedPreset = session.photoPresets[index];
  const preset = capturedPreset ? getFilterPreset(capturedPreset) : undefined;
  const thumbnailFilter = filterConfigToCss(preset ? { presetId: preset.id, adjustments: preset.adjustments } : filter);
  const id = useId();
  const { ref, handleRef, isDragging } = useSortable({
    id,
    index,
    disabled: busy || !src,
  });
  const label = index + 1;
  return (
    <div
      ref={ref}
      className={`photo-slot session-frame ${session.retakeIndex === index ? "retaking" : ""}`}
      data-dragging={isDragging}
    >
      <div className="frame-image">
        {src ? (
          <m.img
            src={src}
            alt={`${copy.progress} ${label}`}
            style={{ filter: thumbnailFilter }}
            initial={reducedMotion ? false : { opacity: 0.55, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.2 }}
          />
        ) : (
          <span>{String(label).padStart(2, "0")}</span>
        )}
        <Button
          ref={handleRef}
          size="icon"
          className={`frame-handle size-11 ${src ? "" : "hidden"}`}
          variant="secondary"
          aria-label={`${actions.movePhoto} ${label}`}
          disabled={busy || !src}
        >
          <GripVertical aria-hidden="true" />
        </Button>
      </div>
      {src && (
        <div className="frame-tools">
          <Button
            variant="ghost"
            size="icon"
            disabled={busy}
            onClick={() => retake(index)}
            aria-label={`${t.retake} ${label}`}
            title={`${t.retake} ${label}`}
          >
            <RotateCcw aria-hidden="true" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            disabled={busy}
            onClick={() => replace(index)}
            aria-label={`${actions.replacePhoto} ${label}`}
            title={`${actions.replacePhoto} ${label}`}
          >
            <ImagePlus aria-hidden="true" />
          </Button>
          {index > 0 && (
            <Button
              variant="ghost"
              size="icon"
              disabled={busy}
              onClick={() => reorder(index, index - 1)}
              aria-label={`${actions.movePhoto} ${label} ${actions.earlier}`}
            >
              <ArrowLeft aria-hidden="true" />
            </Button>
          )}
          {index < session.photos.length - 1 && (
            <Button
              variant="ghost"
              size="icon"
              disabled={busy}
              onClick={() => reorder(index, index + 1)}
              aria-label={`${actions.movePhoto} ${label} ${actions.later}`}
            >
              <ArrowRight aria-hidden="true" />
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

export default function SessionFilmstrip({ count, ...props }: FilmstripProps) {
  const { copy } = useLanguage();
  const occurrences = new Map<string, number>();
  const keys = Array.from({ length: count }, (_, index) => {
    const src = props.session.photos[index];
    if (!src) return `empty-${index}`;
    const occurrence = (occurrences.get(src) ?? 0) + 1;
    occurrences.set(src, occurrence);
    return `${occurrence}:${src}`;
  });
  return (
    <DragDropProvider
      onDragEnd={({ operation, canceled }) => {
        const source = operation.source;
        if (
          !canceled &&
          isSortable(source) &&
          source.initialIndex !== source.index &&
          source.index < props.session.photos.length
        ) {
          props.reorder(source.initialIndex, source.index);
        }
      }}
    >
      <div
        className="photo-tray session-filmstrip"
        role="group"
        tabIndex={0}
        aria-label={copy.previewTitle}
      >
        <LazyMotion features={domAnimation}>
          {keys.map((key, index) => (
            <FilmFrame key={key} index={index} {...props} />
          ))}
        </LazyMotion>
      </div>
    </DragDropProvider>
  );
}
