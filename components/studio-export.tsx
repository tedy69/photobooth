"use client";

import { useState } from "react";
import type { GifPlaybackMode } from "@/engine/animation/gif-encoder";
import type { PrintSheetOptions } from "@/engine/export/exporter";

export type ExtraExport =
  | { kind: "pdf"; options: PrintSheetOptions }
  | { kind: "gif"; playback: GifPlaybackMode; fps: number }
  | { kind: "originals" }
  | { kind: "share" };

export default function StudioExport({
  disabled,
  photoCount,
  shareAvailable,
  preparedShare,
  onExport,
  onShare,
}: {
  disabled: boolean;
  photoCount: number;
  shareAvailable: boolean;
  preparedShare: boolean;
  onExport: (output: ExtraExport) => void;
  onShare: () => void;
}) {
  const [pageSize, setPageSize] =
    useState<PrintSheetOptions["pageSize"]>("4x6");
  const [copies, setCopies] = useState(1);
  const [cropMarks, setCropMarks] = useState(false);
  const [playback, setPlayback] = useState<GifPlaybackMode>("loop");
  const [fps, setFps] = useState(2);
  return (
    <details className="export-options">
      <summary>More export options</summary>
      <fieldset disabled={disabled}>
        <legend>Print PDF</legend>
        <div className="action-row">
          <label>
            Paper size
            <select
              value={pageSize}
              onChange={(event) =>
                setPageSize(event.target.value as PrintSheetOptions["pageSize"])
              }
            >
              <option value="2x6">2 × 6 in</option>
              <option value="4x6">4 × 6 in</option>
              <option value="5x7">5 × 7 in</option>
              <option value="6x8">6 × 8 in</option>
              <option value="a5">A5</option>
              <option value="a4">A4</option>
            </select>
          </label>
          <label>
            Copies per sheet
            <select
              value={copies}
              onChange={(event) => setCopies(Number(event.target.value))}
            >
              {[1, 2, 3, 4].map((count) => (
                <option key={count}>{count}</option>
              ))}
            </select>
          </label>
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={cropMarks}
              onChange={(event) => setCropMarks(event.target.checked)}
            />{" "}
            Crop marks
          </label>
        </div>
        <button
          type="button"
          onClick={() =>
            onExport({
              kind: "pdf",
              options: {
                pageSize,
                copiesPerPage: copies,
                cropMarks,
                orientation: "portrait",
                targetPpi: 300,
                bleedMm: 0,
              },
            })
          }
        >
          Download print PDF
        </button>
      </fieldset>
      {photoCount > 1 && (
        <fieldset disabled={disabled}>
          <legend>GIF from photos</legend>
          <div className="action-row">
            <label>
              Playback
              <select
                value={playback}
                onChange={(event) =>
                  setPlayback(event.target.value as GifPlaybackMode)
                }
              >
                <option value="loop">Loop</option>
                <option value="ping-pong">Back and forth</option>
                <option value="reverse">Reverse</option>
              </select>
            </label>
            <label>
              Frames per second
              <select
                value={fps}
                onChange={(event) => setFps(Number(event.target.value))}
              >
                {[1, 2, 4, 8].map((rate) => (
                  <option key={rate}>{rate}</option>
                ))}
              </select>
            </label>
          </div>
          <button
            type="button"
            onClick={() => onExport({ kind: "gif", playback, fps })}
          >
            Download GIF
          </button>
        </fieldset>
      )}
      <div className="action-row">
        <button
          type="button"
          disabled={disabled}
          onClick={() => onExport({ kind: "originals" })}
        >
          Download original photos (.zip)
        </button>
        {shareAvailable &&
          (preparedShare ? (
            <button type="button" disabled={disabled} onClick={onShare}>
              Share image
            </button>
          ) : (
            <button
              type="button"
              disabled={disabled}
              onClick={() => onExport({ kind: "share" })}
            >
              Prepare image to share
            </button>
          ))}
      </div>
    </details>
  );
}
