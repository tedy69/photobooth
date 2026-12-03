"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLanguage } from "@/hooks/use-language";
import { cameraCopy } from "@/lib/translations/camera";
import type {
  CameraCapabilitiesInfo,
  CameraControlPatch,
} from "@/lib/camera-utils";

export default function CameraHardware({
  capabilities,
  disabled,
  apply,
}: {
  capabilities: CameraCapabilitiesInfo;
  disabled: boolean;
  apply: (changes: CameraControlPatch) => Promise<boolean>;
}) {
  const { language } = useLanguage();
  const copy = cameraCopy[language];
  const modes: Record<string, string> = {
    none: copy.none,
    manual: copy.manual,
    "single-shot": copy.singleShot,
    continuous: copy.continuous,
  };
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  const {
    zoom,
    exposureCompensation,
    torchSupported,
    torchEnabled,
    focusModes,
    currentFocusMode,
    whiteBalanceModes,
    currentWhiteBalanceMode,
  } = capabilities;
  if (
    !zoom &&
    !exposureCompensation &&
    !torchSupported &&
    !focusModes.length &&
    !whiteBalanceModes.length
  )
    return null;

  return (
    <details className="capture-settings">
      <summary>{copy.hardware}</summary>
      <form
        key={JSON.stringify(capabilities)}
        onSubmit={async (event) => {
          event.preventDefault();
          const controls = new FormData(event.currentTarget);
          const patch: CameraControlPatch = {};
          if (zoom) patch.zoom = Number(controls.get("zoom"));
          if (exposureCompensation)
            patch.exposureCompensation = Number(controls.get("exposure"));
          if (torchSupported) patch.torch = controls.has("torch");
          const focus = controls.get("focus");
          const whiteBalance = controls.get("whiteBalance");
          if (typeof focus === "string" && focus) patch.focusMode = focus;
          if (typeof whiteBalance === "string" && whiteBalance)
            patch.whiteBalanceMode = whiteBalance;
          setPending(true);
          setError(false);
          try {
            setError(!(await apply(patch)));
          } finally {
            setPending(false);
          }
        }}
      >
        <fieldset
          className="capture-options hardware-fields"
          disabled={pending || disabled}
          aria-label={copy.available}
        >
          {zoom && (
            <label>
              {copy.zoom}
              <Input
                type="number"
                name="zoom"
                min={zoom.min}
                max={zoom.max}
                step={zoom.step || "any"}
                defaultValue={zoom.current}
                required
              />
            </label>
          )}
          {exposureCompensation && (
            <label>
              {copy.exposure}
              <Input
                type="number"
                name="exposure"
                min={exposureCompensation.min}
                max={exposureCompensation.max}
                step={exposureCompensation.step || "any"}
                defaultValue={exposureCompensation.current}
                required
              />
            </label>
          )}
          {focusModes.length > 0 && (
            <label>
              {copy.focus}
              <select name="focus" defaultValue={currentFocusMode ?? ""}>
                <option value="">{copy.defaultMode}</option>
                {focusModes.map((mode) => (
                  <option key={mode} value={mode}>{Object.hasOwn(modes, mode) ? modes[mode] : mode}</option>
                ))}
              </select>
            </label>
          )}
          {whiteBalanceModes.length > 0 && (
            <label>
              {copy.whiteBalance}
              <select
                name="whiteBalance"
                defaultValue={currentWhiteBalanceMode ?? ""}
              >
                <option value="">{copy.defaultMode}</option>
                {whiteBalanceModes.map((mode) => (
                  <option key={mode} value={mode}>{Object.hasOwn(modes, mode) ? modes[mode] : mode}</option>
                ))}
              </select>
            </label>
          )}
          {torchSupported && (
            <label className="checkbox-label">
              <input
                type="checkbox"
                name="torch"
                defaultChecked={torchEnabled}
              />{" "}
              {copy.torch}
            </label>
          )}
          <Button type="submit" className="min-h-11 h-auto whitespace-normal">{copy.apply}</Button>
        </fieldset>
      </form>
      {error && (
        <p className="feedback error" role="alert">
          {copy.applyError}
        </p>
      )}
    </details>
  );
}
