"use client";

import { Aperture, Camera, ImagePlus, Play } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { Button } from "@/components/ui/button";
import { filterConfigToCss, isNeutralFilterConfig, readFilteredFrame, setFrameBlur } from "@/engine/filters/pipeline";
import type { PhotoFilterConfig } from "@/types/studio";
import Countdown from "./countdown";
import { useLanguage } from "@/hooks/use-language";
import { publicCopy } from "@/lib/translations/public";

export default function CameraViewfinder({
  videoRef,
  ready,
  requesting,
  error,
  sample,
  captured,
  flash,
  grid,
  frame,
  cropSlot,
  mirror,
  filter,
  remaining,
  toolbar,
  onEnable,
  onCancel,
  onDemo,
  onUpload,
}: {
  videoRef: RefObject<HTMLVideoElement | null>;
  ready: boolean;
  requesting: boolean;
  error?: string;
  sample?: string;
  captured?: string;
  flash: boolean;
  grid: boolean;
  frame: { width: number; height: number } | null;
  cropSlot?: { width: number; height: number };
  mirror: boolean;
  filter: PhotoFilterConfig;
  remaining: number | null;
  toolbar: ReactNode;
  onEnable: () => void;
  onCancel: () => void;
  onDemo: () => void;
  onUpload: () => void;
}) {
  const { copy, language } = useLanguage();
  const preview = useRef<HTMLCanvasElement>(null);
  const still = useRef<HTMLImageElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [stageSize, setStageSize] = useState({ width: 0, height: 0 });
  const fallbackFilter = filterConfigToCss(filter);
  const appliesFilter = !isNeutralFilterConfig(filter);
  const isStill = Boolean(captured || sample);
  useEffect(() => {
    if (!grid || !stage.current) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setStageSize({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(stage.current);
    return () => observer.disconnect();
  }, [grid]);
  let cropGuide;
  if (grid && ready && frame?.width && frame.height && cropSlot && stageSize.width > 0) {
    const scale = Math.min(stageSize.width / frame.width, stageSize.height / frame.height);
    const aspect = cropSlot.width / cropSlot.height;
    const width = Math.min(frame.width, frame.height * aspect) * scale;
    const height = width / aspect;
    cropGuide = { width, height, left: (stageSize.width - width) / 2, top: (stageSize.height - height) / 2 };
  }
  useEffect(() => {
    if (!appliesFilter || (!ready && !isStill)) return;
    const canvas = preview.current;
    const source = isStill ? still.current : videoRef.current;
    const ctx = canvas?.getContext("2d", { willReadFrequently: true });
    if (!canvas || !ctx || !source) return;
    let last = 0;
    let frame = 0;
    const draw = (now: number) => {
      const width = source instanceof HTMLVideoElement ? source.videoWidth : source.naturalWidth;
      const height = source instanceof HTMLVideoElement ? source.videoHeight : source.naturalHeight;
      if (width > 0 && height > 0 && (!last || now - last >= 80)) {
        const scale = Math.min(1, 384 / Math.max(width, height));
        const targetW = Math.max(1, Math.round(width * scale));
        const targetH = Math.max(1, Math.round(height * scale));
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }
        try {
          ctx.clearRect(0, 0, targetW, targetH);
          setFrameBlur(ctx, filter);
          ctx.drawImage(source, 0, 0, targetW, targetH);
          ctx.filter = "none";
          ctx.putImageData(readFilteredFrame(ctx, filter), 0, 0);
          canvas.dataset.painted = "true";
          last = now;
        } catch {
          delete canvas.dataset.painted;
          return;
        }
        if (isStill) return;
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      delete canvas.dataset.painted;
    };
  }, [appliesFilter, captured, filter, isStill, ready, sample, videoRef]);
  return (
    <div
      ref={stage}
      className={`camera-stage ${flash ? "shutter-flash" : ""}`}
      data-active={ready || !!sample || !!captured}
    >
      <video
        ref={videoRef}
        autoPlay
        muted
        playsInline
        style={{
          transform: mirror ? "scaleX(-1)" : undefined,
          filter: fallbackFilter,
          visibility: ready && !sample ? "visible" : "hidden",
        }}
      />
      {captured ? (
        <img
          className="captured-backdrop"
          ref={still}
          src={captured}
          alt={copy.previewTitle}
          style={{ filter: fallbackFilter }}
        />
      ) : sample ? (
        <img
          className="sample-stage-image"
          ref={still}
          src={sample}
          alt={copy.sampleLabel}
          style={{ filter: fallbackFilter }}
        />
      ) : (
        !ready && (
          <div className="camera-empty">
            <div className="camera-empty-content">
              <div className="camera-mark">
                <Aperture aria-hidden="true" />
              </div>
              <h2>{requesting ? copy.requesting : copy.cameraOff}</h2>
              <p role={error ? "alert" : undefined}>
                {error || copy.cameraOffNote}
              </p>
              {requesting ? (
                <Button variant="secondary" className="h-11" onClick={onCancel}>
                  {copy.cancel}
                </Button>
              ) : (
                <>
                  <Button className="h-11" onClick={onEnable}>
                    <Camera aria-hidden="true" />{" "}
                    {error ? copy.retry : copy.enable}
                  </Button>
                  <div className="camera-inactive-actions">
                    <Button variant="ghost" className="h-11" onClick={onUpload}>
                      <ImagePlus aria-hidden="true" /> {publicCopy[language].upload}
                    </Button>
                    <Button variant="ghost" className="h-11" onClick={onDemo}>
                      <Play aria-hidden="true" />{" "}
                      {language === "en" ? "Try demo" : copy.sample}
                    </Button>
                  </div>
                </>
              )}
            </div>
          </div>
        )
      )}
      {appliesFilter && (ready || isStill) && (
        <canvas ref={preview} aria-hidden="true" className="filtered-camera-preview"
          data-cover={Boolean(sample && !captured)}
          style={{ transform: !isStill && mirror ? "scaleX(-1)" : undefined }} />
      )}
      {grid && (ready || sample) && (
        <div className="camera-grid" data-crop={Boolean(cropGuide)} aria-hidden="true" style={cropGuide} />
      )}
      {toolbar}
      {remaining !== null && <Countdown remaining={remaining} />}
    </div>
  );
}
