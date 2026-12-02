"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLanguage } from "@/hooks/use-language";
import { getStudioActions } from "@/lib/studio-copy";
import { useComposition } from "@/hooks/use-composition";
import { backgrounds, frames } from "@/lib/backgrounds";
import { STICKER_CATEGORIES, stickers, type Sticker, type StickerCategory } from "@/lib/frames";
import { FILTER_PRESETS, getFilterPreset } from "@/engine/filters/presets";
import { DEFAULT_MANUAL_ADJUSTMENTS } from "@/lib/schemas";
import { getStudioTemplate } from "@/engine/composition/templates";
import { resolveTemplateGeometry } from "@/engine/composition/document";
import { processImportedPhotoFile } from "@/lib/import-utils";
import { encodeSvgDataUrl, sanitizeSvg } from "@/lib/sanitize-svg";
import { processLocalBackgroundRemoval } from "@/engine/segmentation/background-removal";
import {
  listCustomStickers,
  saveCustomSticker,
} from "@/storage/repositories";
import { dataUrlToBlob, blobToDataUrl } from "@/storage/migration";
import type {
  DrawingStroke,
  FontCategory,
  ManualAdjustments,
  PhotoSegmentationConfig,
  StudioDocument,
  StudioLayer,
  StudioTemplate,
  TextLayer,
} from "@/types/studio";

const FONT_CATEGORIES: Array<{
  id: FontCategory;
  label: string;
  family: string;
}> = [
  { id: "editorial-serif", label: "Editorial Serif", family: "Georgia, serif" },
  {
    id: "vintage-typewriter",
    label: "Typewriter",
    family: "'Courier New', Courier, monospace",
  },
  {
    id: "handwritten",
    label: "Handwritten",
    family: "'Brush Script MT', 'Segoe Print', cursive",
  },
  {
    id: "minimal-sans",
    label: "Minimal Sans",
    family: "system-ui, -apple-system, sans-serif",
  },
  {
    id: "modern-display",
    label: "Display",
    family: "'Trebuchet MS', Impact, sans-serif",
  },
  {
    id: "korean",
    label: "Korean / CJK",
    family: "'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif",
  },
];
const NO_CUSTOM_TEMPLATES: StudioTemplate[] = [];

export default function Editor({
  document: doc,
  onChange,
  canUndo = false,
  canRedo = false,
  onUndo,
  onRedo,
  onSaveProject,
  onExportArchive,
  customTemplates = NO_CUSTOM_TEMPLATES,
}: {
  document: StudioDocument;
  onChange: (
    updater: (prev: StudioDocument) => StudioDocument,
    options?: { recordHistory?: boolean; mergeKey?: string },
  ) => void;
  canUndo?: boolean;
  canRedo?: boolean;
  onUndo?: () => void;
  onRedo?: () => void;
  onSaveProject?: () => void;
  onExportArchive?: () => void;
  customTemplates?: StudioTemplate[];
}) {
  const { t, copy, language } = useLanguage();
  const actions = getStudioActions(language);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [stickerCategory, setStickerCategory] =
    useState<StickerCategory>("all");
  const [favoriteStickers, setFavoriteStickers] = useState<string[]>([]);
  const [recentStickers, setRecentStickers] = useState<string[]>([]);
  const [customStickers, setCustomStickers] = useState<Sticker[]>([]);
  const [stickerError, setStickerError] = useState<string | null>(null);

  // Photo slot & filter editing
  const [targetSlot, setTargetSlot] = useState<"all" | number>("all");
  const [beforeAfter, setBeforeAfter] = useState(false);
  const [segMode, setSegMode] =
    useState<PhotoSegmentationConfig["mode"]>("transparent");
  const [segColor, setSegColor] = useState("#f5f3ec");
  const [segFeather, setSegFeather] = useState(8);
  const [segStatus, setSegStatus] = useState<string | null>(null);
  const segAbortRef = useRef<AbortController | null>(null);
  useEffect(() => () => segAbortRef.current?.abort(), []);

  // Drawing tool state
  const [drawActive, setDrawActive] = useState(false);
  const [drawTool, setDrawTool] = useState<DrawingStroke["tool"]>("pen");
  const [drawColor, setDrawColor] = useState("#20231f");
  const [drawWidth, setDrawWidth] = useState(6);
  const [drawOpacity, setDrawOpacity] = useState(1);
  const [activeStroke, setActiveStroke] = useState<DrawingStroke | null>(null);
  const drawOverlayRef = useRef<HTMLCanvasElement>(null);

  // Typography quick state
  const [newTextValue, setNewTextValue] = useState("Memories");
  const [newTextCategory, setNewTextCategory] =
    useState<FontCategory>("editorial-serif");

  // Load persisted custom stickers
  useEffect(() => {
    let active = true;
    void listCustomStickers()
      .then(async (rows) => {
        if (!active) return;
        const loaded = await Promise.all(
          rows.map(async (row) => ({
            id: row.id,
            name: row.name,
            src: await blobToDataUrl(row.blob),
            category: "minimal" as StickerCategory,
            tags: row.tags,
            isCustom: true,
          })),
        );
        if (active) setCustomStickers(loaded);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  // Keyboard shortcuts for Undo/Redo and Delete selected layer
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      const mod = event.metaKey || event.ctrlKey;
      if (mod && event.key.toLowerCase() === "z") {
        event.preventDefault();
        if (event.shiftKey) onRedo?.();
        else onUndo?.();
      } else if (mod && event.key.toLowerCase() === "y") {
        event.preventDefault();
        onRedo?.();
      } else if (
        (event.key === "Delete" || event.key === "Backspace") &&
        selectedId
      ) {
        event.preventDefault();
        onChange((prev) => ({
          ...prev,
          layers: prev.layers.filter((l) => l.id !== selectedId),
        }));
        setSelectedId(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onUndo, onRedo, onChange, selectedId]);

  const template = getStudioTemplate(doc.templateId, customTemplates);
  const geometry = resolveTemplateGeometry(
    template,
    doc.settings.frame.marginScale,
    doc.settings.frame.gapScale,
  );

  // If beforeAfter preview is active, render original unadjusted photos temporarily
  const effectiveDoc = useMemo<StudioDocument>(() => {
    if (!beforeAfter) return doc;
    return {
      ...doc,
      photos: doc.photos.map((p) => ({
        ...p,
        filters: {
          presetId: "original",
          adjustments: { ...DEFAULT_MANUAL_ADJUSTMENTS },
        },
      })),
    };
  }, [beforeAfter, doc]);

  const handleLayersChange = useCallback(
    (nextLayers: StudioLayer[]) => {
      onChange((prev) => ({ ...prev, layers: nextLayers }), {
        mergeKey: "canvas-layer-transform",
      });
    },
    [onChange],
  );

  const [elementRef, containerRef, canvas] = useComposition(
    effectiveDoc,
    handleLayersChange,
    selectedId,
    setSelectedId,
    customTemplates,
  );

  const allStickers = useMemo(
    () => [...stickers, ...customStickers],
    [customStickers],
  );

  const visibleStickers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allStickers.filter((sticker) => {
      if (stickerCategory !== "all" && sticker.category !== stickerCategory) {
        return false;
      }
      if (!q) return true;
      return `${sticker.name} ${sticker.tags.join(" ")}`
        .toLowerCase()
        .includes(q);
    });
  }, [allStickers, search, stickerCategory]);

  const stickerLayers = useMemo(
    () =>
      doc.layers.filter(
        (l): l is Extract<StudioLayer, { type: "sticker" }> =>
          l.type === "sticker",
      ),
    [doc.layers],
  );

  const selectedLayer = doc.layers.find((l) => l.id === selectedId) ?? null;
  const activeSlotIndex = targetSlot === "all" ? 0 : targetSlot;
  const activePhotoSlot = doc.photos[activeSlotIndex];

  const updateSelectedLayer = (
    updater: (layer: StudioLayer) => StudioLayer,
    mergeKey?: string,
  ) => {
    if (!selectedId) return;
    onChange(
      (prev) => ({
        ...prev,
        layers: prev.layers.map((layer) =>
          layer.id === selectedId ? updater(layer) : layer,
        ),
      }),
      { mergeKey },
    );
  };

  const changeSelectedTransform = (
    key: "x" | "y" | "size" | "rotation" | "opacity",
    value: number,
  ) => {
    updateSelectedLayer(
      (layer) => {
        if (key === "x") {
          return { ...layer, x: Math.max(0, Math.min(geometry.width, value)) };
        }
        if (key === "y") {
          return { ...layer, y: Math.max(0, Math.min(geometry.height, value)) };
        }
        if (key === "rotation") {
          return { ...layer, rotation: ((value % 360) + 360) % 360 };
        }
        if (key === "opacity") {
          return { ...layer, opacity: Math.max(0.05, Math.min(1, value)) };
        }
        if (layer.type === "sticker") {
          return {
            ...layer,
            size: Math.max(30, Math.min(geometry.width, value)),
          };
        }
        if (layer.type === "text") {
          return {
            ...layer,
            fontSize: Math.max(12, Math.min(260, Math.round(value / 4))),
          };
        }
        return layer;
      },
      `layer-${key}`,
    );
  };

  const applyFilterPreset = (presetId: (typeof FILTER_PRESETS)[number]["id"]) => {
    const preset = getFilterPreset(presetId);
    onChange((prev) => ({
      ...prev,
      photos: prev.photos.map((slot, idx) =>
        targetSlot === "all" || targetSlot === idx
          ? {
              ...slot,
              filters: {
                presetId: preset.id,
                adjustments: { ...preset.adjustments },
              },
            }
          : slot,
      ),
    }));
  };

  const updateManualAdjustment = (
    key: keyof ManualAdjustments,
    value: number,
  ) => {
    onChange(
      (prev) => ({
        ...prev,
        photos: prev.photos.map((slot, idx) =>
          targetSlot === "all" || targetSlot === idx
            ? {
                ...slot,
                filters: {
                  ...slot.filters,
                  adjustments: { ...slot.filters.adjustments, [key]: value },
                },
              }
            : slot,
        ),
      }),
      { mergeKey: `adj-${key}` },
    );
  };

  const updatePhotoCrop = (
    patch: Partial<{
      zoom: number;
      offsetX: number;
      offsetY: number;
      flipX: boolean;
      flipY: boolean;
    }>,
  ) => {
    onChange(
      (prev) => ({
        ...prev,
        photos: prev.photos.map((slot, idx) => {
          if (targetSlot !== "all" && targetSlot !== idx) return slot;
          return {
            ...slot,
            crop: {
              zoom: patch.zoom ?? slot.crop.zoom,
              offsetX: patch.offsetX ?? slot.crop.offsetX,
              offsetY: patch.offsetY ?? slot.crop.offsetY,
            },
            transform: {
              ...slot.transform,
              flipX: patch.flipX ?? slot.transform.flipX,
              flipY: patch.flipY ?? slot.transform.flipY,
            },
          };
        }),
      }),
      { mergeKey: "photo-crop" },
    );
  };

  const handleUploadSticker = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setStickerError(null);
    try {
      let dataUrl = "";
      let mimeType: "image/png" | "image/svg+xml" | "image/webp" = "image/png";
      let blob: Blob;
      if (file.type === "image/svg+xml" || file.name.endsWith(".svg")) {
        const text = await file.text();
        const sanitized = sanitizeSvg(text);
        dataUrl = encodeSvgDataUrl(sanitized);
        mimeType = "image/svg+xml";
        blob = new Blob([sanitized], { type: "image/svg+xml" });
      } else {
        const imported = await processImportedPhotoFile(file, 600);
        dataUrl = imported.src;
        mimeType = "image/png";
        blob = imported.blob;
      }
      const id = `custom-sticker-${crypto.randomUUID().slice(0, 8)}`;
      const name = file.name.replace(/\.[^.]+$/, "").slice(0, 30) || "Custom";
      await saveCustomSticker({
        id,
        name,
        mimeType,
        blob,
        tags: ["custom"],
        createdAt: Date.now(),
      });
      const newSticker: Sticker = {
        id,
        name,
        src: dataUrl,
        category: "minimal",
        tags: ["custom"],
        isCustom: true,
      };
      setCustomStickers((prev) => [newSticker, ...prev]);
    } catch (err) {
      setStickerError(
        err instanceof Error ? err.message : "Could not import sticker.",
      );
    }
  };

  const handleUploadBackground = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const imported = await processImportedPhotoFile(file, 1600);
      onChange((prev) => ({
        ...prev,
        background: {
          ...prev.background,
          mode: "image",
          imageSrc: imported.src,
        },
      }));
    } catch {
      /* ignore invalid bg upload */
    }
  };

  const runBackgroundRemoval = async () => {
    if (!activePhotoSlot) return;
    segAbortRef.current?.abort();
    const controller = new AbortController();
    segAbortRef.current = controller;
    setSegStatus("Processing locally…");
    try {
      const result = await processLocalBackgroundRemoval({
        src: activePhotoSlot.segmentation?.maskAssetId ?? activePhotoSlot.src,
        config: {
          enabled: true,
          mode: segMode,
          color: segColor,
          secondaryColor: "#dbeafe",
          blurAmount: 16,
          feather: segFeather,
        },
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      onChange((prev) => ({
        ...prev,
        photos: prev.photos.map((slot, idx) =>
          idx === activeSlotIndex
            ? {
                ...slot,
                src: result.dataUrl,
                segmentation: {
                  enabled: true,
                  mode: segMode,
                  color: segColor,
                  feather: segFeather,
                  maskAssetId: slot.segmentation?.maskAssetId ?? slot.src,
                },
              }
            : slot,
        ),
      }));
      setSegStatus(
        "Applied a soft oval mask centered on the photo.",
      );
    } catch (err) {
      if (!(err instanceof DOMException && err.name === "AbortError")) {
        setSegStatus("Could not apply the portrait mask.");
      }
    }
  };

  const restoreOriginalBackground = () => {
    if (!activePhotoSlot?.segmentation?.maskAssetId) return;
    const originalSrc = activePhotoSlot.segmentation.maskAssetId;
    onChange((prev) => ({
      ...prev,
      photos: prev.photos.map((slot, idx) =>
        idx === activeSlotIndex
          ? { ...slot, src: originalSrc, segmentation: undefined }
          : slot,
      ),
    }));
    setSegStatus(null);
  };

  const addTextLayer = () => {
    const cat =
      FONT_CATEGORIES.find((c) => c.id === newTextCategory) ?? FONT_CATEGORIES[0];
    const id = crypto.randomUUID();
    const layer: TextLayer = {
      id,
      type: "text",
      name: newTextValue.slice(0, 20) || "Text",
      visible: true,
      locked: false,
      opacity: 1,
      x: geometry.width / 2,
      y: geometry.height / 2,
      rotation: 0,
      text: newTextValue || "Memories",
      fontFamily: cat.family,
      fontCategory: cat.id,
      fontSize: Math.round(geometry.width * 0.065),
      fontWeight: "bold",
      fontStyle: "normal",
      underline: false,
      letterSpacing: 0,
      lineHeight: 1.2,
      textAlign: "center",
      color: "#20231f",
      backgroundColor: "",
      strokeColor: "#ffffff",
      strokeWidth: 0,
      shadowBlur: 0,
    };
    onChange((prev) => ({ ...prev, layers: [...prev.layers, layer] }));
    setSelectedId(id);
  };

  // Freehand drawing pointer handlers
  const getCanvasCoordinates = (
    e: React.PointerEvent<HTMLCanvasElement>,
  ): { x: number; y: number } => {
    const el = e.currentTarget;
    const rect = el.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / (rect.width || 1)) * geometry.width,
      y: ((e.clientY - rect.top) / (rect.height || 1)) * geometry.height,
    };
  };

  const renderDrawPreview = useCallback(
    (stroke: DrawingStroke | null) => {
      const overlay = drawOverlayRef.current;
      if (!overlay) return;
      const ctx = overlay.getContext("2d");
      if (!ctx) return;
      ctx.clearRect(0, 0, overlay.width, overlay.height);
      if (!stroke || stroke.points.length < 2) return;
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.strokeStyle = stroke.tool === "eraser" ? "#ffffff" : stroke.color;
      ctx.lineWidth = stroke.width;
      ctx.globalAlpha =
        stroke.tool === "highlighter"
          ? Math.min(0.45, stroke.opacity)
          : stroke.opacity;
      ctx.beginPath();
      ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
      for (let i = 1; i < stroke.points.length; i++) {
        ctx.lineTo(stroke.points[i].x, stroke.points[i].y);
      }
      ctx.stroke();
      ctx.restore();
    },
    [],
  );

  const onDrawPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawActive) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getCanvasCoordinates(e);
    const stroke: DrawingStroke = {
      tool: drawTool,
      color: drawColor,
      width:
        drawTool === "pencil"
          ? Math.max(2, Math.round(drawWidth * 0.5))
          : drawTool === "marker"
            ? Math.round(drawWidth * 1.8)
            : drawTool === "highlighter"
              ? Math.round(drawWidth * 2.6)
              : drawWidth,
      opacity: drawOpacity,
      points: [pt],
    };
    setActiveStroke(stroke);
    renderDrawPreview(stroke);
  };

  const onDrawPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawActive || !activeStroke) return;
    const pt = getCanvasCoordinates(e);
    const updated = {
      ...activeStroke,
      points: [...activeStroke.points, pt],
    };
    setActiveStroke(updated);
    renderDrawPreview(updated);
  };

  const onDrawPointerUp = () => {
    if (!drawActive || !activeStroke) return;
    if (activeStroke.points.length >= 2) {
      const id = crypto.randomUUID();
      onChange((prev) => ({
        ...prev,
        layers: [
          ...prev.layers,
          {
            id,
            type: "drawing",
            name: `${activeStroke.tool} stroke`,
            visible: true,
            locked: false,
            opacity: 1,
            x: 0,
            y: 0,
            rotation: 0,
            strokes: [activeStroke],
          },
        ],
      }));
    }
    setActiveStroke(null);
    renderDrawPreview(null);
  };

  const moveLayerOrder = (id: string, delta: -1 | 1) => {
    onChange((prev) => {
      const idx = prev.layers.findIndex((l) => l.id === id);
      if (idx < 0) return prev;
      const targetIdx = idx + delta;
      if (targetIdx < 0 || targetIdx >= prev.layers.length) return prev;
      const next = [...prev.layers];
      const [moved] = next.splice(idx, 1);
      next.splice(targetIdx, 0, moved);
      return { ...prev, layers: next };
    });
  };

  const addStickerLayer = (sticker: Sticker) => {
    const id = crypto.randomUUID();
    setRecentStickers((prev) =>
      [sticker.id, ...prev.filter((s) => s !== sticker.id)].slice(0, 8),
    );
    onChange((prev) => ({
      ...prev,
      layers: [
        ...prev.layers,
        {
          id,
          type: "sticker",
          name: sticker.name,
          visible: true,
          locked: false,
          opacity: 1,
          stickerId: sticker.id,
          src: sticker.src,
          x: geometry.width / 2,
          y: geometry.height / 2,
          size: geometry.width * 0.25,
          rotation: 0,
          flipX: false,
        },
      ],
    }));
    setSelectedId(id);
  };

  const toggleFavoriteSticker = (id: string) => {
    setFavoriteStickers((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  // Helper to ensure unused import warning never triggers on dataUrlToBlob
  void dataUrlToBlob;

  return (
    <div className="editor-container">
      <div className="editor-command-bar" role="toolbar" aria-label="Editor actions">
        <div className="action-row">
          <button
            type="button"
            disabled={!canUndo}
            onClick={onUndo}
            title="Undo (Ctrl/Cmd + Z)"
          >
            {actions.undo}
          </button>
          <button
            type="button"
            disabled={!canRedo}
            onClick={onRedo}
            title="Redo (Ctrl/Cmd + Shift + Z)"
          >
            {actions.redo}
          </button>
          <button
            type="button"
            aria-pressed={beforeAfter}
            onClick={() => setBeforeAfter((v) => !v)}
          >
            {beforeAfter ? "Showing Original" : "Before / After"}
          </button>
          <button
            type="button"
            aria-pressed={doc.settings.snapToGrid}
            onClick={() =>
              onChange((prev) => ({
                ...prev,
                settings: {
                  ...prev.settings,
                  snapToGrid: !prev.settings.snapToGrid,
                },
              }))
            }
          >
            Snap Grid: {doc.settings.snapToGrid ? "On" : "Off"}
          </button>
        </div>
        <div className="action-row">
          {onSaveProject && (
            <button type="button" onClick={onSaveProject}>
              {actions.saveProject}
            </button>
          )}
          {onExportArchive && (
            <button type="button" onClick={onExportArchive}>
              Backup (.zip)
            </button>
          )}
        </div>
      </div>

      <div className="edit-workspace">
        <div className="composition-stage" ref={containerRef}>
          <div
            className="canvas-wrap"
            aria-busy={canvas.status === "loading"}
            style={{ position: "relative" }}
          >
            <canvas ref={elementRef} aria-label={copy.previewTitle} />
            {drawActive && (
              <canvas
                ref={drawOverlayRef}
                width={geometry.width}
                height={geometry.height}
                className="draw-overlay-canvas"
                aria-label="Freehand drawing surface"
                onPointerDown={onDrawPointerDown}
                onPointerMove={onDrawPointerMove}
                onPointerUp={onDrawPointerUp}
                onPointerCancel={onDrawPointerUp}
              />
            )}
          </div>
          {canvas.status === "loading" && (
            <p className="stage-status" role="status">
              {t.processing}
            </p>
          )}
          {canvas.status === "error" && (
            <div className="stage-status" role="alert">
              <p>{copy.exportError}</p>
              <button type="button" onClick={canvas.retry}>
                {copy.retry}
              </button>
            </div>
          )}
          <p className="print-size">
            {template.sizeLabel} · {geometry.width} × {geometry.height} px ·{" "}
            {doc.dimensions.targetPpi ?? 300} PPI
          </p>
        </div>

        <aside className="editor-tools">
          <p className="tool-help">{copy.editHelp}</p>

          <details open>
            <summary>{copy.backgrounds}</summary>
            <div className="background-options">
              {backgrounds.map((background) => (
                <button
                  type="button"
                  key={background.id}
                  aria-label={background.name}
                  title={background.name}
                  aria-pressed={
                    doc.background.mode === "preset" &&
                    doc.background.presetId === background.id
                  }
                  style={{ background: background.preview }}
                  onClick={() =>
                    onChange((prev) => ({
                      ...prev,
                      background: {
                        ...prev.background,
                        mode: "preset",
                        presetId: background.id,
                      },
                    }))
                  }
                >
                  <span className="swatch-label">{background.name}</span>
                </button>
              ))}
            </div>
            <div className="subtool-group">
              <label className="inline-control">
                Custom solid color
                <input
                  type="color"
                  aria-label="Custom background color"
                  value={doc.background.color || "#ffffff"}
                  onChange={(e) =>
                    onChange(
                      (prev) => ({
                        ...prev,
                        background: {
                          ...prev.background,
                          mode: "solid",
                          color: e.target.value,
                        },
                      }),
                      { mergeKey: "bg-color" },
                    )
                  }
                />
              </label>
              <div className="action-row">
                <button
                  type="button"
                  aria-pressed={doc.background.mode === "blurred-photo"}
                  onClick={() =>
                    onChange((prev) => ({
                      ...prev,
                      background: {
                        ...prev.background,
                        mode: "blurred-photo",
                        blurAmount: 16,
                      },
                    }))
                  }
                >
                  Blur Photo Backdrop
                </button>
                <button
                  type="button"
                  aria-pressed={doc.background.mode === "transparent"}
                  onClick={() =>
                    onChange((prev) => ({
                      ...prev,
                      background: { ...prev.background, mode: "transparent" },
                    }))
                  }
                >
                  Transparent
                </button>
              </div>
              <label className="upload-inline-label">
                Upload background image
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  onChange={(e) => void handleUploadBackground(e)}
                />
              </label>
            </div>
          </details>

          <details open>
            <summary>{copy.frames}</summary>
            <div className="frame-options">
              {frames.map((frame) => (
                <button
                  type="button"
                  key={frame.id}
                  aria-pressed={doc.settings.frame.frameId === frame.id}
                  onClick={() =>
                    onChange((prev) => ({
                      ...prev,
                      settings: {
                        ...prev.settings,
                        frame: { ...prev.settings.frame, frameId: frame.id },
                      },
                    }))
                  }
                >
                  {frame.name}
                </button>
              ))}
            </div>
            <div className="subtool-group">
              <label>
                Corner radius ({doc.settings.frame.borderRadius}px)
                <input
                  type="range"
                  min={0}
                  max={48}
                  value={doc.settings.frame.borderRadius}
                  onChange={(e) =>
                    onChange(
                      (prev) => ({
                        ...prev,
                        settings: {
                          ...prev.settings,
                          frame: {
                            ...prev.settings.frame,
                            borderRadius: Number(e.target.value),
                          },
                        },
                      }),
                      { mergeKey: "frame-radius" },
                    )
                  }
                />
              </label>
              <label>
                Margins ({Math.round(doc.settings.frame.marginScale * 100)}%)
                <input
                  type="range"
                  min={50}
                  max={180}
                  value={Math.round(doc.settings.frame.marginScale * 100)}
                  onChange={(e) =>
                    onChange(
                      (prev) => ({
                        ...prev,
                        settings: {
                          ...prev.settings,
                          frame: {
                            ...prev.settings.frame,
                            marginScale: Number(e.target.value) / 100,
                          },
                        },
                      }),
                      { mergeKey: "frame-margin" },
                    )
                  }
                />
              </label>
              <label>
                Slot gap ({Math.round(doc.settings.frame.gapScale * 100)}%)
                <input
                  type="range"
                  min={20}
                  max={180}
                  value={Math.round(doc.settings.frame.gapScale * 100)}
                  onChange={(e) =>
                    onChange(
                      (prev) => ({
                        ...prev,
                        settings: {
                          ...prev.settings,
                          frame: {
                            ...prev.settings.frame,
                            gapScale: Number(e.target.value) / 100,
                          },
                        },
                      }),
                      { mergeKey: "frame-gap" },
                    )
                  }
                />
              </label>
            </div>
          </details>

          <details open>
            <summary>{t.stickers.replace(":", "")}</summary>
            <label className="search-label">
              <span className="sr-only">{copy.search}</span>
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={copy.search}
              />
            </label>
            <div className="sticker-category-row">
              <select
                aria-label="Sticker category"
                value={stickerCategory}
                onChange={(e) =>
                  setStickerCategory(e.target.value as StickerCategory)
                }
              >
                {STICKER_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            {recentStickers.length > 0 && !search && (
              <div className="subtool-note">
                Recent:{" "}
                {recentStickers
                  .map((id) => allStickers.find((s) => s.id === id))
                  .filter((s): s is Sticker => Boolean(s))
                  .map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      className="chip-button"
                      onClick={() => addStickerLayer(s)}
                    >
                      {s.name}
                    </button>
                  ))}
              </div>
            )}
            <div className="sticker-options">
              {visibleStickers.map((sticker) => (
                <button
                  type="button"
                  key={sticker.id}
                  aria-label={sticker.name}
                  title={sticker.name}
                  onClick={() => addStickerLayer(sticker)}
                >
                  <img src={sticker.src} alt="" />
                  <span>{sticker.name}</span>
                </button>
              ))}
            </div>
            {visibleStickers.length === 0 && (
              <p role="status">{copy.search}: 0</p>
            )}
            <div className="subtool-group">
              <label className="upload-inline-label">
                Upload custom sticker (PNG, WebP, SVG)
                <input
                  type="file"
                  accept="image/png,image/webp,image/svg+xml"
                  onChange={(e) => void handleUploadSticker(e)}
                />
              </label>
              {stickerError && (
                <p className="feedback error" role="alert">
                  {stickerError}
                </p>
              )}
            </div>
          </details>

          {stickerLayers.length > 0 && (
            <section className="sticker-controls" aria-label={copy.selection}>
              <label>
                {copy.selection}
                <select
                  aria-label={copy.selection}
                  value={
                    selectedLayer?.type === "sticker" ? selectedLayer.id : ""
                  }
                  onChange={(event) =>
                    setSelectedId(event.target.value || null)
                  }
                >
                  <option value="">{copy.selection}</option>
                  {stickerLayers.map((sticker, i) => (
                    <option key={sticker.id} value={sticker.id}>
                      {sticker.name} {i + 1}
                    </option>
                  ))}
                </select>
              </label>
              {selectedLayer && selectedLayer.type === "sticker" && (
                <>
                  {(
                    [
                      ["x", copy.horizontal, geometry.width],
                      ["y", copy.vertical, geometry.height],
                      ["size", copy.size, geometry.width],
                      ["rotation", copy.rotation, 359],
                    ] as const
                  ).map(([key, label, max]) => (
                    <label key={key}>
                      {label}
                      <input
                        type="range"
                        min={key === "size" ? 30 : 0}
                        max={max}
                        step={1}
                        value={Math.round(selectedLayer[key])}
                        onChange={(event) =>
                          changeSelectedTransform(
                            key,
                            Number(event.target.value),
                          )
                        }
                      />
                    </label>
                  ))}
                  <div className="action-row">
                    <button
                      type="button"
                      onClick={() =>
                        updateSelectedLayer((l) =>
                          l.type === "sticker" ? { ...l, flipX: !l.flipX } : l,
                        )
                      }
                    >
                      Flip
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        toggleFavoriteSticker(selectedLayer.stickerId)
                      }
                    >
                      {favoriteStickers.includes(selectedLayer.stickerId)
                        ? "Favorited"
                        : "Favorite"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onChange((prev) => ({
                          ...prev,
                          layers: prev.layers.filter(
                            (l) => l.id !== selectedLayer.id,
                          ),
                        }));
                        setSelectedId(null);
                      }}
                    >
                      {copy.remove}
                    </button>
                  </div>
                </>
              )}
              <button
                type="button"
                onClick={() => {
                  onChange((prev) => ({
                    ...prev,
                    layers: prev.layers.filter((l) => l.type !== "sticker"),
                  }));
                  setSelectedId(null);
                }}
              >
                {t.clearStickers}
              </button>
            </section>
          )}

          <details>
            <summary>Filters, Crop & Cutout</summary>
            <div className="subtool-group">
              <label>
                Target photo
                <select
                  value={String(targetSlot)}
                  onChange={(e) =>
                    setTargetSlot(
                      e.target.value === "all" ? "all" : Number(e.target.value),
                    )
                  }
                >
                  <option value="all">Apply to all photos</option>
                  {doc.photos.map((_, idx) => (
                    <option key={idx} value={idx}>
                      Photo {idx + 1}
                    </option>
                  ))}
                </select>
              </label>

              <div className="preset-grid">
                {FILTER_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    aria-pressed={activePhotoSlot?.filters.presetId === preset.id}
                    onClick={() => applyFilterPreset(preset.id)}
                  >
                    {preset.name}
                  </button>
                ))}
              </div>

              {activePhotoSlot && (
                <div className="adjustments-list">
                  {(
                    [
                      ["brightness", "Brightness", -100, 100, 1],
                      ["contrast", "Contrast", -100, 100, 1],
                      ["saturation", "Saturation", -100, 100, 1],
                      ["exposure", "Exposure", -100, 100, 1],
                      ["temperature", "Temperature", -100, 100, 1],
                      ["tint", "Tint", -100, 100, 1],
                      ["highlights", "Highlights", -100, 100, 1],
                      ["shadows", "Shadows", -100, 100, 1],
                      ["vibrance", "Vibrance", -100, 100, 1],
                      ["fade", "Film Fade", 0, 100, 1],
                      ["grain", "Film Grain", 0, 100, 1],
                      ["vignette", "Vignette", 0, 100, 1],
                      ["sharpness", "Sharpness", 0, 100, 1],
                      ["blur", "Blur", 0, 12, 0.5],
                    ] as const
                  ).map(([key, label, min, max, step]) => (
                    <label key={key}>
                      {label} ({activePhotoSlot.filters.adjustments[key]})
                      <input
                        type="range"
                        min={min}
                        max={max}
                        step={step}
                        value={activePhotoSlot.filters.adjustments[key]}
                        onChange={(e) =>
                          updateManualAdjustment(key, Number(e.target.value))
                        }
                      />
                    </label>
                  ))}

                  <label>
                    Zoom ({activePhotoSlot.crop.zoom.toFixed(1)}×)
                    <input
                      type="range"
                      min={1}
                      max={3}
                      step={0.1}
                      value={activePhotoSlot.crop.zoom}
                      onChange={(e) =>
                        updatePhotoCrop({ zoom: Number(e.target.value) })
                      }
                    />
                  </label>
                  <label>
                    Pan horizontal
                    <input
                      type="range"
                      min={-1}
                      max={1}
                      step={0.05}
                      value={activePhotoSlot.crop.offsetX}
                      onChange={(e) =>
                        updatePhotoCrop({ offsetX: Number(e.target.value) })
                      }
                    />
                  </label>
                  <label>
                    Pan vertical
                    <input
                      type="range"
                      min={-1}
                      max={1}
                      step={0.05}
                      value={activePhotoSlot.crop.offsetY}
                      onChange={(e) =>
                        updatePhotoCrop({ offsetY: Number(e.target.value) })
                      }
                    />
                  </label>
                  <div className="action-row">
                    <button
                      type="button"
                      onClick={() =>
                        updatePhotoCrop({
                          flipX: !activePhotoSlot.transform.flipX,
                        })
                      }
                    >
                      Flip Horizontal
                    </button>
                    <button
                      type="button"
                      onClick={() => applyFilterPreset("original")}
                    >
                      Reset Filters
                    </button>
                  </div>

                  <div className="segmentation-box">
                    <strong>Portrait vignette</strong>
                    <p className="quiet-note">Apply a soft oval mask centered on the photo.</p>
                    <label>
                      Replacement
                      <select
                        value={segMode}
                        onChange={(e) =>
                          setSegMode(
                            e.target.value as PhotoSegmentationConfig["mode"],
                          )
                        }
                      >
                        <option value="transparent">Transparent</option>
                        <option value="blur">Blurred Background</option>
                        <option value="solid">Solid Color</option>
                        <option value="gradient">Soft Gradient</option>
                      </select>
                    </label>
                    {segMode === "solid" && (
                      <label className="inline-control">
                        Background Color
                        <input
                          type="color"
                          value={segColor}
                          onChange={(e) => setSegColor(e.target.value)}
                        />
                      </label>
                    )}
                    <label>
                      Edge feather ({segFeather})
                      <input
                        type="range"
                        min={2}
                        max={20}
                        value={segFeather}
                        onChange={(e) => setSegFeather(Number(e.target.value))}
                      />
                    </label>
                    <div className="action-row">
                      <button
                        type="button"
                        onClick={() => void runBackgroundRemoval()}
                      >
                        Apply portrait vignette
                      </button>
                      {activePhotoSlot.segmentation?.maskAssetId && (
                        <button
                          type="button"
                          onClick={restoreOriginalBackground}
                        >
                          Restore Original
                        </button>
                      )}
                    </div>
                    {segStatus && <p className="quiet-note">{segStatus}</p>}
                  </div>
                </div>
              )}
            </div>
          </details>

          <details>
            <summary>Typography & Branding</summary>
            <div className="subtool-group">
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={doc.settings.branding.enabled}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      settings: {
                        ...prev.settings,
                        branding: {
                          ...prev.settings.branding,
                          enabled: e.target.checked,
                        },
                      },
                    }))
                  }
                />
                Show footer caption
              </label>
              {doc.settings.branding.enabled && (
                <>
                  <label>
                    Footer caption text
                    <input
                      value={doc.settings.branding.text}
                      maxLength={80}
                      onChange={(e) =>
                        onChange(
                          (prev) => ({
                            ...prev,
                            settings: {
                              ...prev.settings,
                              branding: {
                                ...prev.settings.branding,
                                text: e.target.value,
                              },
                            },
                          }),
                          { mergeKey: "branding-text" },
                        )
                      }
                    />
                  </label>
                  <label className="checkbox-label">
                    <input
                      type="checkbox"
                      checked={doc.settings.branding.showDate}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          settings: {
                            ...prev.settings,
                            branding: {
                              ...prev.settings.branding,
                              showDate: e.target.checked,
                            },
                          },
                        }))
                      }
                    />
                    Include date stamp
                  </label>
                  {doc.settings.branding.showDate && (
                    <label>
                      Date format
                      <select
                        value={doc.settings.branding.dateFormat}
                        onChange={(e) =>
                          onChange((prev) => ({
                            ...prev,
                            settings: {
                              ...prev.settings,
                              branding: {
                                ...prev.settings.branding,
                                dateFormat: e.target.value as
                                  | "iso"
                                  | "short"
                                  | "long"
                                  | "dot",
                              },
                            },
                          }))
                        }
                      >
                        <option value="dot">YYYY.MM.DD</option>
                        <option value="iso">YYYY-MM-DD</option>
                        <option value="short">Short locale</option>
                        <option value="long">Long locale</option>
                      </select>
                    </label>
                  )}
                </>
              )}

              <hr />
              <label>
                Add text layer
                <input
                  value={newTextValue}
                  onChange={(e) => setNewTextValue(e.target.value)}
                  maxLength={120}
                  placeholder="Enter custom text…"
                />
              </label>
              <label>
                Font style
                <select
                  value={newTextCategory}
                  onChange={(e) =>
                    setNewTextCategory(e.target.value as FontCategory)
                  }
                >
                  {FONT_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </label>
              <button type="button" onClick={addTextLayer}>
                + Add Text to Strip
              </button>

              {selectedLayer?.type === "text" && (
                <div className="selected-text-controls">
                  <label>
                    Edit selected text
                    <input
                      value={selectedLayer.text}
                      onChange={(e) =>
                        updateSelectedLayer(
                          (l) =>
                            l.type === "text"
                              ? { ...l, text: e.target.value, name: e.target.value || "Text" }
                              : l,
                          "text-edit",
                        )
                      }
                    />
                  </label>
                  <label className="inline-control">
                    Text Color
                    <input
                      type="color"
                      value={selectedLayer.color}
                      onChange={(e) =>
                        updateSelectedLayer(
                          (l) =>
                            l.type === "text"
                              ? { ...l, color: e.target.value }
                              : l,
                          "text-color",
                        )
                      }
                    />
                  </label>
                  <label>
                    Font Size ({selectedLayer.fontSize}px)
                    <input
                      type="range"
                      min={12}
                      max={200}
                      value={selectedLayer.fontSize}
                      onChange={(e) =>
                        updateSelectedLayer(
                          (l) =>
                            l.type === "text"
                              ? { ...l, fontSize: Number(e.target.value) }
                              : l,
                          "text-size",
                        )
                      }
                    />
                  </label>
                  <div className="action-row">
                    <button
                      type="button"
                      aria-pressed={selectedLayer.fontStyle === "italic"}
                      onClick={() =>
                        updateSelectedLayer((l) =>
                          l.type === "text"
                            ? {
                                ...l,
                                fontStyle:
                                  l.fontStyle === "italic" ? "normal" : "italic",
                              }
                            : l,
                        )
                      }
                    >
                      Italic
                    </button>
                    <button
                      type="button"
                      aria-pressed={selectedLayer.underline}
                      onClick={() =>
                        updateSelectedLayer((l) =>
                          l.type === "text"
                            ? { ...l, underline: !l.underline }
                            : l,
                        )
                      }
                    >
                      Underline
                    </button>
                  </div>
                </div>
              )}
            </div>
          </details>

          <details>
            <summary>Drawing & Handwriting</summary>
            <div className="subtool-group">
              <button
                type="button"
                className={drawActive ? "primary" : ""}
                aria-pressed={drawActive}
                onClick={() => setDrawActive((v) => !v)}
              >
                {drawActive ? "Finish Drawing" : "Draw on Strip"}
              </button>
              <label>
                Brush Tool
                <select
                  value={drawTool}
                  onChange={(e) =>
                    setDrawTool(e.target.value as DrawingStroke["tool"])
                  }
                >
                  <option value="pen">Pen</option>
                  <option value="pencil">Pencil</option>
                  <option value="marker">Marker</option>
                  <option value="highlighter">Highlighter</option>
                  <option value="eraser">Eraser</option>
                </select>
              </label>
              <label className="inline-control">
                Ink Color
                <input
                  type="color"
                  value={drawColor}
                  onChange={(e) => setDrawColor(e.target.value)}
                />
              </label>
              <label>
                Brush Size ({drawWidth}px)
                <input
                  type="range"
                  min={2}
                  max={40}
                  value={drawWidth}
                  onChange={(e) => setDrawWidth(Number(e.target.value))}
                />
              </label>
              <label>
                Brush Opacity ({Math.round(drawOpacity * 100)}%)
                <input
                  type="range"
                  min={15}
                  max={100}
                  value={Math.round(drawOpacity * 100)}
                  onChange={(e) => setDrawOpacity(Number(e.target.value) / 100)}
                />
              </label>
              {doc.layers.some((l) => l.type === "drawing") && (
                <button
                  type="button"
                  onClick={() =>
                    onChange((prev) => ({
                      ...prev,
                      layers: prev.layers.filter((l) => l.type !== "drawing"),
                    }))
                  }
                >
                  Clear Drawings
                </button>
              )}
            </div>
          </details>

          {doc.layers.length > 0 && (
            <details>
              <summary>Layers ({doc.layers.length})</summary>
              <ul className="layer-list">
                {[...doc.layers].reverse().map((layer) => (
                  <li
                    key={layer.id}
                    className={`layer-item ${selectedId === layer.id ? "selected" : ""}`}
                  >
                    <button
                      type="button"
                      className="layer-select-btn"
                      onClick={() => setSelectedId(layer.id)}
                    >
                      {layer.name} ({layer.type})
                    </button>
                    <div className="layer-item-actions">
                      <button
                        type="button"
                        aria-label={`Toggle visibility for ${layer.name}`}
                        onClick={() =>
                          onChange((prev) => ({
                            ...prev,
                            layers: prev.layers.map((l) =>
                              l.id === layer.id
                                ? { ...l, visible: !l.visible }
                                : l,
                            ),
                          }))
                        }
                      >
                        {layer.visible ? "Hide" : "Show"}
                      </button>
                      <button
                        type="button"
                        aria-label={`Lock ${layer.name}`}
                        onClick={() =>
                          onChange((prev) => ({
                            ...prev,
                            layers: prev.layers.map((l) =>
                              l.id === layer.id ? { ...l, locked: !l.locked } : l,
                            ),
                          }))
                        }
                      >
                        {layer.locked ? "Unlock" : "Lock"}
                      </button>
                      <button
                        type="button"
                        aria-label={`Move ${layer.name} up`}
                        onClick={() => moveLayerOrder(layer.id, 1)}
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        aria-label={`Move ${layer.name} down`}
                        onClick={() => moveLayerOrder(layer.id, -1)}
                      >
                        ↓
                      </button>
                      <button
                        type="button"
                        aria-label={`Duplicate ${layer.name}`}
                        onClick={() => {
                          const copyId = crypto.randomUUID();
                          onChange((prev) => ({
                            ...prev,
                            layers: [
                              ...prev.layers,
                              {
                                ...structuredClone(layer),
                                id: copyId,
                                x: Math.min(geometry.width, layer.x + 24),
                                y: Math.min(geometry.height, layer.y + 24),
                              },
                            ],
                          }));
                          setSelectedId(copyId);
                        }}
                      >
                        Dup
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${layer.name}`}
                        onClick={() => {
                          onChange((prev) => ({
                            ...prev,
                            layers: prev.layers.filter((l) => l.id !== layer.id),
                          }));
                          if (selectedId === layer.id) setSelectedId(null);
                        }}
                      >
                        ×
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </aside>
      </div>
    </div>
  );
}
