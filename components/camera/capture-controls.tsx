"use client";

import { Check, ImagePlus, RotateCcw, SwitchCamera, Timer } from "lucide-react";
import {
  LazyMotion,
  domAnimation,
  domMax,
  m,
  useReducedMotion,
} from "motion/react";
import type { Ref } from "react";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/hooks/use-language";
import { getStudioActions } from "@/lib/studio-copy";
import { cameraCopy } from "@/lib/translations/camera";

export type CaptureKind = "photo" | "strip" | "gif" | "video";

const captureModes: readonly CaptureKind[] = ["photo", "strip", "gif", "video"];

export function CaptureModes({
  value,
  choices,
  disabled,
  onChange,
}: {
  value: CaptureKind;
  choices: CaptureKind[];
  disabled: boolean;
  onChange: (value: CaptureKind) => void;
}) {
  const reduce = useReducedMotion();
  const { language } = useLanguage();
  const labels = cameraCopy[language];

  return (
    <div className="camera-mode-rail" aria-label={labels.captureMode} role="group">
      <LazyMotion features={domMax}>
        {captureModes
          .filter((kind) => choices.includes(kind))
          .map((kind) => (
            <Button
              key={kind}
              variant="ghost"
              className="capture-mode h-11"
              aria-pressed={value === kind}
              disabled={disabled}
              onClick={() => onChange(kind)}
            >
              {value === kind && (
                <m.span
                  className="capture-mode-selection"
                  layoutId={reduce ? undefined : "camera-active-mode"}
                  transition={{ type: "spring", stiffness: 480, damping: 40 }}
                  aria-hidden="true"
                />
              )}
              <span>{kind === "gif" ? "GIF" : labels[kind]}</span>
            </Button>
          ))}
      </LazyMotion>
    </div>
  );
}

export default function CaptureControls({
  busy,
  ready,
  retaking,
  complete,
  hasSession,
  isMotion,
  shutterLabel,
  shutterRef,
  timer,
  setTimer,
  onImport,
  onSwitchCamera,
  onShutter,
  onCancel,
  onReview,
  onReset,
}: {
  busy: boolean;
  ready: boolean;
  retaking: boolean;
  complete: boolean;
  hasSession: boolean;
  isMotion: boolean;
  shutterLabel: string;
  shutterRef: Ref<HTMLButtonElement>;
  timer: number;
  setTimer: (seconds: number) => void;
  onImport: () => void;
  onSwitchCamera?: () => void;
  onShutter: () => void;
  onCancel: () => void;
  onReview: () => void;
  onReset: () => void;
}) {
  const { copy, language } = useLanguage();
  const actions = getStudioActions(language);
  const reduce = useReducedMotion();

  if (complete && !busy)
    return (
      <LazyMotion features={domAnimation}>
        <m.div
          className="capture-complete-actions"
          initial={reduce ? false : { opacity: 0.7, y: 3 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22 }}
        >
          <Button variant="ghost" className="h-11" onClick={onReset}>
            <RotateCcw aria-hidden="true" /> {copy.reset}
          </Button>
          <Button className="h-12" onClick={onReview}>
            <Check aria-hidden="true" /> {copy.review}
          </Button>
        </m.div>
      </LazyMotion>
    );
  return (
    <div className="capture-actions">
      <div className="capture-dock-side">
        <label className="capture-timer">
          <Timer aria-hidden="true" />
          <select
            value={timer}
            aria-label={copy.timer}
            onChange={(event) => setTimer(Number(event.target.value))}
            disabled={busy}
          >
            <option value={0}>{copy.noDelay}</option>
            <option value={3}>3 s</option>
            <option value={5}>5 s</option>
            <option value={10}>10 s</option>
          </select>
        </label>
      </div>
      {busy ? (
        <Button
          variant="secondary"
          className="capture-cancel"
          onClick={onCancel}
        >
          {copy.cancel}
        </Button>
      ) : (
        <LazyMotion features={domAnimation}>
          <Button
            asChild
            variant="ghost"
            size="icon"
            className="shutter-button size-[76px] rounded-full p-[5px]"
          >
            <m.button
              type="button"
              ref={shutterRef}
              disabled={!ready}
              aria-label={shutterLabel}
              data-record={isMotion}
              onClick={onShutter}
              whileTap={reduce ? undefined : { scale: 0.94 }}
              transition={{ duration: 0.13 }}
            >
              <span className="shutter-dot" aria-hidden="true" />
            </m.button>
          </Button>
        </LazyMotion>
      )}
      <div className="capture-dock-side capture-dock-end">
        <Button
          variant="secondary"
          size="icon"
          className="size-11"
          disabled={busy}
          onClick={onImport}
          aria-label={
            retaking ? actions.importReplacement : actions.importPhotos
          }
          title={retaking ? actions.importReplacement : actions.importPhotos}
        >
          <ImagePlus aria-hidden="true" />
        </Button>
        {onSwitchCamera && (
          <Button
            variant="ghost"
            size="icon"
            className="size-11"
            disabled={busy}
            onClick={onSwitchCamera}
            aria-label={actions.switchCamera}
            title={actions.switchCamera}
          >
            <SwitchCamera aria-hidden="true" />
          </Button>
        )}
        {hasSession && (
          <Button
            variant="ghost"
            size="icon"
            className="size-11 capture-reset"
            disabled={busy}
            onClick={onReset}
            aria-label={copy.reset}
            title={copy.reset}
          >
            <RotateCcw aria-hidden="true" />
          </Button>
        )}
      </div>
    </div>
  );
}
