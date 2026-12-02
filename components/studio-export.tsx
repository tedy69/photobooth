"use client";

import { useEffect, useState } from "react";
import {
  Download,
  Film,
  Image,
  PackageOpen,
  Printer,
  Share2,
} from "lucide-react";
import type { GifPlaybackMode } from "@/engine/animation/gif-encoder";
import {
  getPrintLayout,
  type PrintSheetOptions,
} from "@/engine/export/print-layout";
import type { StudioDocument, StudioTemplate } from "@/types/studio";
import { useLanguage } from "@/hooks/use-language";
import { getStudioActions } from "@/lib/studio-copy";
import { AdaptiveDialog } from "@/components/shared/adaptive-dialog";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export type ExportFormat = "png" | "jpeg" | "webp";
export type ExtraExport =
  | { kind: "pdf"; options: PrintSheetOptions }
  | { kind: "gif"; playback: GifPlaybackMode; fps: number }
  | { kind: "originals" }
  | { kind: "share" };

const paperSizes = [
  ["2x6", "2 × 6 in"],
  ["4x6", "4 × 6 in"],
  ["5x7", "5 × 7 in"],
  ["6x8", "6 × 8 in"],
  ["a5", "A5"],
  ["a4", "A4"],
];

function ExportSelect({
  label,
  value,
  options,
  change,
  disabled,
}: {
  label: string;
  value: string;
  options: string[][];
  change: (value: string) => void;
  disabled: boolean;
}) {
  return (
    <div className="grid gap-1.5">
      <span className="text-sm font-medium">{label}</span>
      <Select value={value} onValueChange={change} disabled={disabled}>
        <SelectTrigger className="h-11 w-full" aria-label={label}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent className="z-[80]">
          {options.map(([key, text]) => (
            <SelectItem key={key} value={key}>
              {text}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function useExportProof(
  open: boolean,
  doc: StudioDocument,
  templates: StudioTemplate[],
) {
  const [image, setImage] = useState<{
    document: StudioDocument;
    url: string;
  }>();
  const [failed, setFailed] = useState<StudioDocument>();
  useEffect(() => {
    if (!open) return;
    const work = new AbortController();
    let url: string | undefined;
    void import("@/engine/rendering/fabric-renderer")
      .then(({ exportStudioDocumentBlob }) =>
        exportStudioDocumentBlob(doc, {
          format: "png",
          multiplier: 0.35,
          customTemplates: templates,
          signal: work.signal,
        }),
      )
      .then((result) => {
        if (work.signal.aborted) return;
        url = URL.createObjectURL(result.blob);
        setImage({ document: doc, url });
      })
      .catch(() => {
        if (!work.signal.aborted) setFailed(doc);
      });
    return () => {
      work.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [open, doc, templates]);
  return {
    src: image?.document === doc ? image.url : undefined,
    failed: failed === doc,
  };
}

export default function StudioExport({
  open,
  onOpenChange,
  doc,
  templates,
  disabled,
  photoCount,
  format,
  setFormat,
  scale,
  setScale,
  webp,
  shareAvailable,
  preparedShare,
  canSave,
  onSave,
  onDownload,
  onBackup,
  onExport,
  onShare,
  onCancel,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  doc: StudioDocument;
  templates: StudioTemplate[];
  disabled: boolean;
  photoCount: number;
  format: ExportFormat;
  setFormat: (format: ExportFormat) => void;
  scale: number;
  setScale: (scale: number) => void;
  webp: boolean;
  shareAvailable: boolean;
  preparedShare: boolean;
  canSave: boolean;
  onSave: () => void;
  onDownload: () => void;
  onBackup: () => void;
  onExport: (output: ExtraExport) => void;
  onShare: () => void;
  onCancel: () => void;
}) {
  const { t, copy, language } = useLanguage();
  const actions = getStudioActions(language);
  const [tab, setTab] = useState("image");
  const [pageSize, setPageSize] =
    useState<PrintSheetOptions["pageSize"]>("4x6");
  const [copies, setCopies] = useState(1);
  const [cropMarks, setCropMarks] = useState(false);
  const [playback, setPlayback] = useState<GifPlaybackMode>("loop");
  const [fps, setFps] = useState(2);
  const proof = useExportProof(open, doc, templates);
  const options: PrintSheetOptions = {
    pageSize,
    copiesPerPage: copies,
    cropMarks,
    orientation: "portrait",
    targetPpi: 300,
    bleedMm: 0,
  };
  const layout = getPrintLayout(
    options,
    doc.dimensions.width / doc.dimensions.height,
  );
  const { width, height } = doc.dimensions;
  const actualScale = Math.min(
    scale,
    2,
    4096 / Math.max(width, height),
    Math.sqrt(12000000 / (width * height)),
  );
  const proofImage = proof.src ? (
    <img src={proof.src} alt="Current composition" />
  ) : (
    <p>{proof.failed ? "Preview unavailable" : t.processing}</p>
  );
  return (
    <AdaptiveDialog
      title="Export your print"
      description="Choose an image, print sheet, animation, or project archive."
      open={open}
      onOpenChange={onOpenChange}
      className="studio-export-dialog sm:max-w-3xl"
    >
      <Tabs value={tab} onValueChange={setTab} activationMode="manual">
        <TabsList className="export-tabs grid h-auto w-full grid-flow-col auto-cols-fr">
          <TabsTrigger value="image" className="h-11">
            <Image aria-hidden="true" />
            Photo
          </TabsTrigger>
          <TabsTrigger value="print" className="h-11">
            <Printer aria-hidden="true" />
            Print
          </TabsTrigger>
          {photoCount > 1 && (
            <TabsTrigger value="animation" className="h-11">
              <Film aria-hidden="true" />
              Animation
            </TabsTrigger>
          )}
          <TabsTrigger value="files" className="h-11">
            <PackageOpen aria-hidden="true" />
            Project
          </TabsTrigger>
        </TabsList>
        <TabsContent value="image" className="export-proof-grid">
          <div className="export-proof">{proofImage}</div>
          <div className="export-options-stack">
            <ExportSelect
              label={copy.format}
              value={format}
              disabled={disabled}
              change={(value) => setFormat(value as ExportFormat)}
              options={[
                ["png", "PNG"],
                ["jpeg", "JPEG"],
                ...(webp ? [["webp", "WebP"]] : []),
              ]}
            />
            <p className="export-dimensions">
              {Math.round(width * actualScale)} ×{" "}
              {Math.round(height * actualScale)} px
            </p>
            <Button className="h-11" disabled={disabled} onClick={onDownload}>
              <Download aria-hidden="true" />
              {t.downloadStrip}
            </Button>
            <Button
              variant="secondary"
              className="h-11"
              disabled={disabled || !canSave}
              onClick={onSave}
            >
              {t.saveToGallery}
            </Button>
            {shareAvailable && (
              <Button
                variant="ghost"
                className="h-11"
                disabled={disabled}
                onClick={
                  preparedShare ? onShare : () => onExport({ kind: "share" })
                }
              >
                <Share2 aria-hidden="true" />
                {preparedShare ? "Share image" : "Prepare image to share"}
              </Button>
            )}
            <details className="export-advanced">
              <summary>Image options</summary>
              <ExportSelect
                label={actions.exportSize}
                value={String(scale)}
                disabled={disabled}
                change={(value) => setScale(Number(value))}
                options={[
                  ["1", actions.actualSize],
                  ["2", actions.highResolution],
                ]}
              />
            </details>
          </div>
        </TabsContent>
        <TabsContent value="print" className="export-proof-grid">
          <div className="export-proof">
            <div
              className="paper-proof"
              aria-label="Print preview"
              style={{ aspectRatio: layout.widthIn / layout.heightIn }}
            >
              {layout.placements.map(({ x, y, drawW, drawH }, i) => (
                <div
                  key={i}
                  className="paper-placement"
                  data-crop={cropMarks}
                  style={{
                    left: `${(x / layout.widthIn) * 100}%`,
                    top: `${(y / layout.heightIn) * 100}%`,
                    width: `${(drawW / layout.widthIn) * 100}%`,
                    height: `${(drawH / layout.heightIn) * 100}%`,
                  }}
                >
                  {proof.src && <img src={proof.src} alt="" />}
                </div>
              ))}
            </div>
          </div>
          <div className="export-options-stack">
            <ExportSelect
              label="Paper size"
              value={pageSize}
              disabled={disabled}
              change={(value) =>
                setPageSize(value as PrintSheetOptions["pageSize"])
              }
              options={paperSizes}
            />
            <p className="export-dimensions">
              {layout.widthIn} × {layout.heightIn} in
            </p>
            <Button
              className="h-11"
              disabled={disabled}
              onClick={() => onExport({ kind: "pdf", options })}
            >
              <Download aria-hidden="true" />
              Download print PDF
            </Button>
            <details className="export-advanced">
              <summary>Print options</summary>
              <ExportSelect
                label="Copies per sheet"
                value={String(copies)}
                disabled={disabled}
                change={(value) => setCopies(Number(value))}
                options={[1, 2, 3, 4].map((value) => [
                  String(value),
                  String(value),
                ])}
              />
              <label className="export-checkbox">
                <input
                  type="checkbox"
                  checked={cropMarks}
                  onChange={(event) => setCropMarks(event.target.checked)}
                />
                Crop marks
              </label>
            </details>
          </div>
        </TabsContent>
        {photoCount > 1 && (
          <TabsContent value="animation" className="export-options-stack pt-4">
            <ExportSelect
              label="Playback"
              value={playback}
              disabled={disabled}
              change={(value) => setPlayback(value as GifPlaybackMode)}
              options={[
                ["loop", "Loop"],
                ["ping-pong", "Back and forth"],
                ["reverse", "Reverse"],
              ]}
            />
            <ExportSelect
              label="Frames per second"
              value={String(fps)}
              disabled={disabled}
              change={(value) => setFps(Number(value))}
              options={[1, 2, 4, 8].map((value) => [
                String(value),
                String(value),
              ])}
            />
            <Button
              disabled={disabled}
              onClick={() => onExport({ kind: "gif", playback, fps })}
            >
              <Download aria-hidden="true" />
              Download GIF
            </Button>
          </TabsContent>
        )}
        <TabsContent value="files" className="export-options-stack pt-4">
          <Button
            variant="outline"
            disabled={disabled}
            onClick={() => onExport({ kind: "originals" })}
          >
            Download original photos (.zip)
          </Button>
          <Button variant="outline" disabled={disabled} onClick={onBackup}>
            Backup (.zip)
          </Button>
        </TabsContent>
      </Tabs>
      {disabled && (
        <div className="flex items-center justify-between gap-3">
          <p aria-live="polite">{t.processing}</p>
          <Button variant="outline" onClick={onCancel}>
            Cancel export
          </Button>
        </div>
      )}
    </AdaptiveDialog>
  );
}
