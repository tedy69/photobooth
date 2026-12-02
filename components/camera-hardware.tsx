"use client";

import { useState } from "react";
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
      <summary>Camera hardware controls</summary>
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
          aria-label="Available camera controls"
        >
          {zoom && (
            <label>
              Zoom
              <input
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
              Exposure compensation
              <input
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
              Focus mode
              <select name="focus" defaultValue={currentFocusMode ?? ""}>
                <option value="">Camera default</option>
                {focusModes.map((mode) => (
                  <option key={mode}>{mode}</option>
                ))}
              </select>
            </label>
          )}
          {whiteBalanceModes.length > 0 && (
            <label>
              White balance
              <select
                name="whiteBalance"
                defaultValue={currentWhiteBalanceMode ?? ""}
              >
                <option value="">Camera default</option>
                {whiteBalanceModes.map((mode) => (
                  <option key={mode}>{mode}</option>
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
              Torch
            </label>
          )}
          <button type="submit">Apply camera settings</button>
        </fieldset>
      </form>
      {error && (
        <p className="feedback error" role="alert">
          The camera could not apply these settings. Try different values.
        </p>
      )}
    </details>
  );
}
