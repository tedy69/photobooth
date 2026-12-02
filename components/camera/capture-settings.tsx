"use client";

import { Settings2 } from "lucide-react";
import { AdaptiveDialog } from "@/components/shared/adaptive-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import CameraHardware from "@/components/camera-hardware";
import { useLanguage } from "@/hooks/use-language";
import type { useCamera } from "@/hooks/use-camera";
import {
  RESOLUTION_CONSTRAINTS,
  type ResolutionPreset,
} from "@/lib/camera-utils";
import { getStudioActions } from "@/lib/studio-copy";

interface CapturePreferences {
  autoInterval: number;
  mirror: boolean;
  grid: boolean;
  sound: boolean;
  flash: boolean;
}

export default function CaptureSettings({
  open,
  onOpenChange,
  camera,
  cameraReady,
  isSample,
  disabled,
  multiShot,
  preferences,
  onPreferencesChange,
  frameRate,
  setFrameRate,
  fullscreen,
  onToggleFullscreen,
  videoSupported,
  onRecord,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  camera: ReturnType<typeof useCamera>[1];
  cameraReady: boolean;
  isSample: boolean;
  disabled: boolean;
  multiShot: boolean;
  preferences: CapturePreferences;
  onPreferencesChange: (patch: Partial<CapturePreferences>) => void;
  frameRate?: number;
  setFrameRate: (rate?: number) => void;
  fullscreen: boolean;
  onToggleFullscreen: () => void;
  videoSupported: boolean;
  onRecord: (format: "gif" | "video") => void;
}) {
  const { copy, language } = useLanguage();
  const actions = getStudioActions(language);
  return (
    <AdaptiveDialog
      title={actions.captureSettings}
      description="Adjust timing and the viewfinder for this session."
      open={open}
      onOpenChange={onOpenChange}
      trigger={
        <Button
          variant="ghost"
          size="icon"
          className="viewfinder-action size-11 rounded-full"
          aria-label={actions.captureSettings}
          title={actions.captureSettings}
          disabled={disabled}
        >
          <Settings2 aria-hidden="true" />
        </Button>
      }
    >
      <div className="camera-settings">
        {multiShot && (
          <label>
            Seconds between photos
            <Input
              type="number"
              min={1}
              max={30}
              value={preferences.autoInterval}
              disabled={disabled}
              onChange={(event) => {
                const next = event.currentTarget.valueAsNumber;
                if (Number.isFinite(next))
                  onPreferencesChange({
                    autoInterval: Math.min(30, Math.max(1, Math.round(next))),
                  });
              }}
            />
          </label>
        )}
        <div className="camera-settings-switches">
          {(
            [
              ...(!isSample ? [["mirror", copy.mirror] as const] : []),
              ["grid", actions.grid],
              ["sound", actions.sounds],
              ["flash", actions.flash],
            ] as const
          ).map(([key, label]) => (
            <label className="checkbox-label" key={key}>
              <input
                type="checkbox"
                checked={preferences[key]}
                disabled={disabled}
                onChange={(event) =>
                  onPreferencesChange({ [key]: event.target.checked })
                }
              />
              {label}
            </label>
          ))}
        </div>
        {cameraReady && (
          <>
            <h3>Camera hardware</h3>
            {camera.negotiatedResolution && (
              <p className="text-sm text-muted-foreground">
                {camera.negotiatedResolution.width} ×{" "}
                {camera.negotiatedResolution.height}
                {camera.negotiatedResolution.frameRate
                  ? ` · ${camera.negotiatedResolution.frameRate} fps`
                  : ""}
              </p>
            )}
            <div className="camera-device-options">
              {camera.devices.length > 1 && (
                <label>
                  {actions.cameraDevice}
                  <select
                    disabled={disabled}
                    value={camera.activeDeviceId}
                    onChange={(event) =>
                      void camera.selectDevice(event.target.value, frameRate)
                    }
                  >
                    {camera.devices.map(({ deviceId, label }) => (
                      <option key={deviceId} value={deviceId}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label>
                {actions.cameraResolution}
                <select
                  value={camera.resolutionPreset}
                  disabled={disabled}
                  onChange={(event) =>
                    void camera.startCamera({
                      resolution: event.target.value as ResolutionPreset,
                      frameRate,
                    })
                  }
                >
                  {Object.keys(RESOLUTION_CONSTRAINTS).map((value) => (
                    <option key={value} value={value}>
                      {value === "auto" ? "Automatic" : value}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Preferred frame rate
                <select
                  disabled={disabled}
                  value={frameRate ?? ""}
                  onChange={(event) => {
                    const next = Number(event.target.value) || undefined;
                    setFrameRate(next);
                    void camera.startCamera({ frameRate: next });
                  }}
                >
                  <option value="">Automatic</option>
                  {[24, 30, 60].map((rate) => (
                    <option key={rate} value={rate}>
                      {rate} fps
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <CameraHardware
              capabilities={camera.capabilities}
              disabled={disabled}
              apply={camera.applyTrackControl}
            />
          </>
        )}
        <div className="action-row">
          {fullscreen && (
            <Button
              variant="outline"
              onClick={() => {
                onOpenChange(false);
                onToggleFullscreen();
              }}
            >
              Toggle fullscreen
            </Button>
          )}
          {cameraReady && (
            <>
              <Button
                variant="outline"
                disabled={disabled}
                onClick={() => {
                  onOpenChange(false);
                  onRecord("gif");
                }}
              >
                Capture 2-second GIF
              </Button>
              {videoSupported && (
                <Button
                  variant="outline"
                  disabled={disabled}
                  onClick={() => {
                    onOpenChange(false);
                    onRecord("video");
                  }}
                >
                  Record 3-second clip
                </Button>
              )}
            </>
          )}
        </div>
      </div>
    </AdaptiveDialog>
  );
}
