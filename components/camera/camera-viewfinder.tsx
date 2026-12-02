"use client";

import { Aperture, Camera, ImagePlus, Play } from "lucide-react";
import type { ReactNode, Ref } from "react";
import { Button } from "@/components/ui/button";
import Countdown from "./countdown";
import { useLanguage } from "@/hooks/use-language";

export default function CameraViewfinder({
  videoRef,
  ready,
  requesting,
  error,
  sample,
  captured,
  flash,
  grid,
  mirror,
  filter,
  remaining,
  toolbar,
  onEnable,
  onCancel,
  onDemo,
  onUpload,
}: {
  videoRef: Ref<HTMLVideoElement>;
  ready: boolean;
  requesting: boolean;
  error?: string;
  sample?: string;
  captured?: string;
  flash: boolean;
  grid: boolean;
  mirror: boolean;
  filter: string;
  remaining: number | null;
  toolbar: ReactNode;
  onEnable: () => void;
  onCancel: () => void;
  onDemo: () => void;
  onUpload: () => void;
}) {
  const { copy, language } = useLanguage();
  return (
    <div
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
          filter,
          visibility: ready && !sample ? "visible" : "hidden",
        }}
      />
      {captured ? (
        <img
          className="captured-backdrop"
          src={captured}
          alt={copy.previewTitle}
          style={{ filter }}
        />
      ) : sample ? (
        <img
          className="sample-stage-image"
          src={sample}
          alt={copy.sampleLabel}
          style={{ filter }}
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
                      <ImagePlus aria-hidden="true" /> Upload photos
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
      {grid && (ready || sample) && (
        <div className="camera-grid" aria-hidden="true" />
      )}
      {toolbar}
      {remaining !== null && <Countdown remaining={remaining} />}
    </div>
  );
}
