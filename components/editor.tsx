"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Download,
  Ellipsis,
  Maximize2,
  Minus,
  Plus,
  Redo2,
  Save,
  Undo2,
} from "lucide-react";
import EditorWorkspace, {
  type EditorTool,
} from "@/components/editor/editor-workspace";
import SortableLayers from "@/components/editor/sortable-layers";
import PhotoToolsPanel from "@/components/editor/photo-tools-panel";
import SegmentationPanel from "@/components/editor/segmentation-panel";
import ColorPicker from "@/components/editor/color-picker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useLanguage } from "@/hooks/use-language";
import { getStudioActions } from "@/lib/studio-copy";
import { getColorCopy } from "@/lib/translations/color";
import { getSegmentationCopy } from "@/lib/translations/segmentation";
import { exportCopy } from "@/lib/translations/export";
import { message } from "@/lib/translations/locale";
import { editorToolsCopy } from "@/lib/translations/editor-tools";
import { workspaceCopy } from "@/lib/translations/workspace";
import { useComposition } from "@/hooks/use-composition";
import { backgrounds, frames } from "@/lib/backgrounds";
import {
  STICKER_CATEGORIES,
  stickers,
  type Sticker,
  type StickerCategory,
} from "@/lib/frames";
import { FILTER_PRESETS, getFilterPreset } from "@/engine/filters/presets";
import { DEFAULT_MANUAL_ADJUSTMENTS } from "@/lib/schemas";
import { getStudioTemplate } from "@/engine/composition/templates";
import { resolveTemplateGeometry } from "@/engine/composition/document";
import { PHOTO_IMPORT_ACCEPT, processImportedPhotoFile } from "@/lib/import-utils";
import { encodeSvgDataUrl, sanitizeSvg } from "@/lib/sanitize-svg";
import { originalPhotoSource } from "@/engine/segmentation/photo-sources";
import { listCustomStickers, saveCustomSticker } from "@/storage/repositories";
import { blobToDataUrl } from "@/storage/migration";
import type {
  DrawingStroke,
  FontCategory,
  ManualAdjustments,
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
const initialGradient = [{ color: "#f5f3ec", offset: 0 }, { color: "#dbeafe", offset: 1 }];

function backdropColor(doc: StudioDocument, color: string): StudioDocument {
  return { ...doc, background: { ...doc.background, mode: "solid", color } };
}

function gradientColor(doc: StudioDocument, index: number, color: string): StudioDocument {
  const stops = doc.background.gradientStops ?? initialGradient;
  return {
    ...doc,
    background: {
      ...doc.background,
      mode: "gradient",
      gradientStops: stops.map((stop, position) => position === index ? { ...stop, color } : stop),
    },
  };
}

function frameColor(doc: StudioDocument, color: string): StudioDocument {
  return { ...doc, settings: { ...doc.settings, frame: { ...doc.settings.frame, color } } };
}

export default function Editor({
  document: doc,
  onChange,
  canUndo = false,
  canRedo = false,
  onUndo,
  onRedo,
  onSaveProject,
  onExportArchive,
  onExport,
  onRetake,
  onReset,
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
  onExport?: () => void;
  onRetake?: () => void;
  onReset?: () => void;
  customTemplates?: StudioTemplate[];
}) {
  const { t, copy, language } = useLanguage();
  const actions = getStudioActions(language);
  const colors = getColorCopy(language);
  const backgroundLabels = getSegmentationCopy(language);
  const labels = workspaceCopy[language];
  const toolsCopy = editorToolsCopy[language];
  const formatNumber = new Intl.NumberFormat(language);
  const [tool, setTool] = useState<EditorTool>("background");
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [zoom, setZoom] = useState(1);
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
  const [comparedPhotos, setComparedPhotos] = useState<string[]>([]);
  const [colorPreview, setColorPreview] = useState<{
    tool: EditorTool;
    update: (document: StudioDocument) => StudioDocument;
  } | null>(null);

  // Drawing tool state
  const [drawActive, setDrawActive] = useState(false);
  const [drawTool, setDrawTool] = useState<DrawingStroke["tool"]>("pen");
  const [drawColor, setDrawColor] = useState("#20231f");
  const [drawWidth, setDrawWidth] = useState(6);
  const [drawOpacity, setDrawOpacity] = useState(1);
  const [activeStroke, setActiveStroke] = useState<DrawingStroke | null>(null);
  const drawOverlayRef = useRef<HTMLCanvasElement>(null);

  // Typography quick state
  const [newTextValue, setNewTextValue] = useState(labels.textDefault);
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
      if (mod && event.key.toLowerCase() === "s" && onSaveProject) {
        event.preventDefault();
        onSaveProject();
      } else if (mod && event.key.toLowerCase() === "z") {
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
  }, [onUndo, onRedo, onChange, onSaveProject, selectedId]);

  const template = getStudioTemplate(doc.templateId, customTemplates);
  const geometry = resolveTemplateGeometry(
    template,
    doc.settings.frame.marginScale,
    doc.settings.frame.gapScale,
  );

  const effectiveDoc = useMemo<StudioDocument>(() => {
    const visible = colorPreview?.tool === tool ? colorPreview.update(doc) : doc;
    const compareBackground = tool === "background" && comparedPhotos.length > 0;
    if (!beforeAfter && !compareBackground) return visible;
    return {
      ...visible,
      photos: visible.photos.map((p) => ({
        ...p,
        src: compareBackground && comparedPhotos.includes(p.id) ? originalPhotoSource(p) : p.src,
        filters: beforeAfter ? {
          presetId: "original",
          adjustments: { ...DEFAULT_MANUAL_ADJUSTMENTS },
        } : p.filters,
      })),
    };
  }, [beforeAfter, colorPreview, comparedPhotos, doc, tool]);

  const previewColor = (
    value: string | null,
    update: (document: StudioDocument, color: string) => StudioDocument,
  ) =>
    setColorPreview(value === null ? null : { tool, update: (document) => update(document, value) });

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
    zoom,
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
    updateSelectedLayer((layer) => {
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
    }, `layer-${key}`);
  };

  const applyFilterPreset = (
    presetId: (typeof FILTER_PRESETS)[number]["id"],
  ) => {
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

  const addTextLayer = () => {
    const cat =
      FONT_CATEGORIES.find((c) => c.id === newTextCategory) ??
      FONT_CATEGORIES[0];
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

  const renderDrawPreview = useCallback((stroke: DrawingStroke | null) => {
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
  }, []);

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

  const moveLayerOrder = (id: string, delta: number) => {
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

  const inspector = (
    <aside className="editor-tools">
      <details open={tool === "background"} hidden={tool !== "background"}>
        <summary onClick={(event) => event.preventDefault()}>
          {copy.backgrounds}
        </summary>
        <SegmentationPanel
          photos={doc.photos}
          onChange={onChange}
          comparing={comparedPhotos.length > 0}
          onCompare={setComparedPhotos}
        />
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
              <span
                className="background-tile"
                style={{ background: background.preview }}
              />
              <span>{background.name}</span>
            </button>
          ))}
        </div>
        <div className="subtool-group">
          <ColorPicker
            label={language === "en" ? "Custom background color" : backgroundLabels.color}
            value={doc.background.color || "#ffffff"}
            opacity
            onPreview={(value) => previewColor(value, backdropColor)}
            onChange={(value) => onChange((previous) => backdropColor(previous, value))}
          />
          {doc.background.mode === "gradient" && (doc.background.gradientStops ?? initialGradient).map((stop, index) => (
            <ColorPicker
              key={index}
              label={index === 0 ? backgroundLabels.color : backgroundLabels.endColor}
              value={stop.color}
              opacity
              onPreview={(value) => previewColor(value, (previous, color) => gradientColor(previous, index, color))}
              onChange={(value) => onChange((previous) => gradientColor(previous, index, value))}
            />
          ))}
          <div className="action-row">
            <Button type="button" variant="outline" aria-pressed={doc.background.mode === "gradient"}
              onClick={() => onChange((previous) => ({
                ...previous,
                background: { ...previous.background, mode: "gradient", gradientStops: previous.background.gradientStops ?? initialGradient },
              }))}>
              {backgroundLabels.gradient}
            </Button>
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
              accept={PHOTO_IMPORT_ACCEPT}
              onChange={(e) => void handleUploadBackground(e)}
            />
          </label>
        </div>
      </details>

      <details open={tool === "frame"} hidden={tool !== "frame"}>
        <summary onClick={(event) => event.preventDefault()}>
          {copy.frames}
        </summary>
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
              <span className="frame-tile">
                {(frame.preview || frame.src) && (
                  <img
                    src={frame.preview || frame.src}
                    alt=""
                    width="56"
                    height="56"
                  />
                )}
              </span>
              <span>{frame.name}</span>
            </button>
          ))}
        </div>
        {doc.settings.frame.frameId !== "none" && (
          <div className="subtool-group">
            <ColorPicker
              label={colors.frame}
              value={doc.settings.frame.frameId === "gold" && doc.settings.frame.color === "#20231f"
                ? "#b8860b" : doc.settings.frame.color}
              resetValue={doc.settings.frame.frameId === "gold" ? "#b8860b" : "#20231f"}
              opacity
              onPreview={(value) => previewColor(value, frameColor)}
              onChange={(value) => onChange((previous) => frameColor(previous, value))}
            />
          </div>
        )}
      </details>
      <details open={tool === "layout"} hidden={tool !== "layout"}>
        <summary onClick={(event) => event.preventDefault()}>{labels.layout}</summary>
        <p className="quiet-note">
          {template.name} · {template.sizeLabel}
        </p>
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
          <Button
            variant="secondary"
            className="h-11"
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
            Snap to grid
          </Button>
        </div>
      </details>

      <details open={tool === "stickers"} hidden={tool !== "stickers"}>
        <summary onClick={(event) => event.preventDefault()}>
          {t.stickers.replace(":", "")}
        </summary>
        <label className="search-label">
          <span className="sr-only">{copy.search}</span>
          <Input
            type="search"
            className="h-11"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={copy.search}
          />
        </label>
        <div className="sticker-category-row">
          <Select
            value={stickerCategory}
            onValueChange={(value) =>
              setStickerCategory(value as StickerCategory)
            }
          >
            <SelectTrigger
              aria-label={toolsCopy.stickerCategory}
              className="h-11 w-full"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="z-[80]">
              {STICKER_CATEGORIES.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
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
        {visibleStickers.length === 0 && <p role="status">{copy.search}: 0</p>}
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

      {tool === "stickers" && stickerLayers.length > 0 && (
        <section className="sticker-controls" aria-label={copy.selection}>
          <label>
            {copy.selection}
            <select
              aria-label={copy.selection}
              value={selectedLayer?.type === "sticker" ? selectedLayer.id : ""}
              onChange={(event) => setSelectedId(event.target.value || null)}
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
                      changeSelectedTransform(key, Number(event.target.value))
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
                  onClick={() => toggleFavoriteSticker(selectedLayer.stickerId)}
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

      {(tool === "photos" || tool === "filters") && (
        <PhotoToolsPanel tool={tool} photos={doc.photos} target={targetSlot}
          selectTarget={setTargetSlot} compare={beforeAfter} toggleCompare={() => setBeforeAfter(!beforeAfter)}
          applyPreset={applyFilterPreset} adjust={updateManualAdjustment} crop={updatePhotoCrop} />
      )}

      <details open={tool === "text"} hidden={tool !== "text"}>
        <summary onClick={(event) => event.preventDefault()}>{labels.text}</summary>
        <div className="subtool-group">
          <label className="grid gap-1.5 text-sm">
            {labels.insertText}
            <Input
              className="h-11"
              value={newTextValue}
              onChange={(e) => setNewTextValue(e.target.value)}
              maxLength={120}
              placeholder={toolsCopy.customText}
            />
          </label>
          <div className="editor-fonts" role="group" aria-label={toolsCopy.fontStyle}>
            {FONT_CATEGORIES.map((font) => (
              <button
                key={font.id}
                type="button"
                aria-pressed={newTextCategory === font.id}
                onClick={() => setNewTextCategory(font.id)}
              >
                <span aria-hidden="true" style={{ fontFamily: font.family }}>
                  Aa
                </span>
                {font.label}
              </button>
            ))}
          </div>
          <Button className="h-11" onClick={addTextLayer}>
            <Plus aria-hidden="true" /> {toolsCopy.addText}
          </Button>
          <details className="editor-advanced">
            <summary>{toolsCopy.footer}</summary>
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
              {toolsCopy.showCaption}
            </label>
            {doc.settings.branding.enabled && (
              <>
                <label>
                  {toolsCopy.caption}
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
                  {toolsCopy.dateStamp}
                </label>
                {doc.settings.branding.showDate && (
                  <label>
                    {toolsCopy.dateFormat}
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
                      <option value="short">{toolsCopy.shortDate}</option>
                      <option value="long">{toolsCopy.longDate}</option>
                    </select>
                  </label>
                )}
              </>
            )}
          </details>

          {selectedLayer?.type === "text" && (
            <div className="selected-text-controls">
              <label className="grid gap-1.5 text-sm">
                {toolsCopy.editText}
                <Input
                  className="h-11"
                  value={selectedLayer.text}
                  onChange={(e) =>
                    updateSelectedLayer(
                      (l) =>
                        l.type === "text"
                          ? {
                              ...l,
                              text: e.target.value,
                              name: e.target.value || labels.text,
                            }
                          : l,
                      "text-edit",
                    )
                  }
                />
              </label>
              <ColorPicker
                label={colors.text}
                value={selectedLayer.color}
                resetValue="#20231f"
                opacity
                onPreview={(value) => previewColor(value, (previous, color) => ({
                  ...previous,
                  layers: previous.layers.map((layer) => layer.id === selectedLayer.id && layer.type === "text" ? { ...layer, color } : layer),
                }))}
                onChange={(color) => updateSelectedLayer((layer) => layer.type === "text" ? { ...layer, color } : layer)}
              />
              <ColorPicker
                label={colors.textBackground}
                value={selectedLayer.backgroundColor ?? "transparent"}
                resetValue="transparent"
                opacity
                onPreview={(value) => previewColor(value, (previous, backgroundColor) => ({
                  ...previous,
                  layers: previous.layers.map((layer) => layer.id === selectedLayer.id && layer.type === "text" ? { ...layer, backgroundColor } : layer),
                }))}
                onChange={(backgroundColor) => updateSelectedLayer((layer) => layer.type === "text" ? { ...layer, backgroundColor } : layer)}
              />
              <label>
                {toolsCopy.fontSize} ({formatNumber.format(selectedLayer.fontSize)}px)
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
                  {toolsCopy.italic}
                </button>
                <button
                  type="button"
                  aria-pressed={selectedLayer.underline}
                  onClick={() =>
                    updateSelectedLayer((l) =>
                      l.type === "text" ? { ...l, underline: !l.underline } : l,
                    )
                  }
                >
                  {toolsCopy.underline}
                </button>
              </div>
            </div>
          )}
        </div>
      </details>

      <details open={tool === "draw"} hidden={tool !== "draw"}>
        <summary onClick={(event) => event.preventDefault()}>
          {toolsCopy.drawing}
        </summary>
        <div className="subtool-group">
          <button
            type="button"
            className={drawActive ? "primary" : ""}
            aria-pressed={drawActive}
            onClick={() => setDrawActive((v) => !v)}
          >
            {drawActive ? toolsCopy.finishDrawing : toolsCopy.startDrawing}
          </button>
          <label>
            {toolsCopy.brush}
            <select
              value={drawTool}
              onChange={(e) =>
                setDrawTool(e.target.value as DrawingStroke["tool"])
              }
            >
              <option value="pen">{toolsCopy.pen}</option>
              <option value="pencil">{toolsCopy.pencil}</option>
              <option value="marker">{toolsCopy.marker}</option>
              <option value="highlighter">{toolsCopy.highlighter}</option>
              <option value="eraser">{toolsCopy.eraser}</option>
            </select>
          </label>
          <ColorPicker label={colors.ink} value={drawColor} resetValue="#20231f" onChange={setDrawColor} />
          <label>
            {toolsCopy.brushSize} ({formatNumber.format(drawWidth)}px)
            <input
              type="range"
              min={2}
              max={40}
              value={drawWidth}
              onChange={(e) => setDrawWidth(Number(e.target.value))}
            />
          </label>
          <label>
            {toolsCopy.brushOpacity} ({new Intl.NumberFormat(language, { style: "percent" }).format(drawOpacity)})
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
              {toolsCopy.clearDrawings}
            </button>
          )}
        </div>
      </details>

      {(doc.layers.length > 0 || tool === "layers") && (
        <details open={tool === "layers"} hidden={tool !== "layers"}>
          <summary onClick={(event) => event.preventDefault()}>
            {labels.layers} ({formatNumber.format(doc.layers.length)})
          </summary>
          {doc.layers.length === 0 && (
            <p className="quiet-note">
              {toolsCopy.emptyLayers}
            </p>
          )}
          <SortableLayers
            layers={doc.layers}
            selected={selectedId}
            onMove={moveLayerOrder}
          >
            {(layer) => (
              <>
                <button
                  type="button"
                  className="layer-select-btn"
                  onClick={() => setSelectedId(layer.id)}
                >
                  {layer.name} ({toolsCopy[`${layer.type}Layer`]})
                </button>
                <div className="layer-item-actions">
                  <button
                    type="button"
                    aria-label={message(toolsCopy.visibility, { name: layer.name })}
                    onClick={() =>
                      onChange((prev) => ({
                        ...prev,
                        layers: prev.layers.map((l) =>
                          l.id === layer.id ? { ...l, visible: !l.visible } : l,
                        ),
                      }))
                    }
                  >
                    {layer.visible ? toolsCopy.hide : toolsCopy.show}
                  </button>
                  <button
                    type="button"
                    aria-label={message(toolsCopy.lockLayer, { name: layer.name })}
                    onClick={() =>
                      onChange((prev) => ({
                        ...prev,
                        layers: prev.layers.map((l) =>
                          l.id === layer.id ? { ...l, locked: !l.locked } : l,
                        ),
                      }))
                    }
                  >
                    {layer.locked ? toolsCopy.unlock : toolsCopy.lock}
                  </button>
                  <button
                    type="button"
                    aria-label={message(toolsCopy.moveUp, { name: layer.name })}
                    onClick={() => moveLayerOrder(layer.id, 1)}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    aria-label={message(toolsCopy.moveDown, { name: layer.name })}
                    onClick={() => moveLayerOrder(layer.id, -1)}
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    aria-label={message(toolsCopy.duplicate, { name: layer.name })}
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
                    <span aria-hidden="true">⧉</span>
                  </button>
                  <button
                    type="button"
                    aria-label={message(toolsCopy.delete, { name: layer.name })}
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
              </>
            )}
          </SortableLayers>
        </details>
      )}
    </aside>
  );
  return (
    <div className="editor-container">
      <div
        className="editor-command-bar"
        role="group"
        aria-label={labels.editorActions}
      >
        <Input
          aria-label={labels.projectName}
          className="editor-name h-11"
          value={doc.name}
          maxLength={120}
          onChange={(event) => {
            const name = event.target.value;
            onChange((prev) => ({ ...prev, name }), {
              mergeKey: "project-name",
            });
          }}
          onBlur={() => {
            if (!doc.name.trim())
              onChange((prev) => ({ ...prev, name: template.name }));
          }}
        />
        <div className="editor-history">
          <Button
            variant="ghost"
            size="icon"
            className="size-11"
            disabled={!canUndo}
            onClick={onUndo}
            title={`${actions.undo} (Ctrl/Cmd + Z)`}
            aria-label={actions.undo}
          >
            <Undo2 aria-hidden="true" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="size-11"
            disabled={!canRedo}
            onClick={onRedo}
            title={`${actions.redo} (Ctrl/Cmd + Shift + Z)`}
            aria-label={actions.redo}
          >
            <Redo2 aria-hidden="true" />
          </Button>
        </div>
        <div className="editor-primary-actions">
          {onSaveProject && (
            <Button
              variant="ghost"
              size="icon"
              className="size-11"
              aria-label={actions.saveProject}
              title={actions.saveProject}
              onClick={onSaveProject}
            >
              <Save aria-hidden="true" />
            </Button>
          )}
          {onExport && (
            <Button className="h-11" aria-haspopup="dialog" onClick={onExport}>
              <Download aria-hidden="true" />
              {exportCopy[language].export}
            </Button>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="size-11"
                aria-label={labels.sessionActions}
              >
                <Ellipsis aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {onRetake && (
                <DropdownMenuItem onSelect={onRetake}>
                  {t.retake}
                </DropdownMenuItem>
              )}
              {onExportArchive && (
                <DropdownMenuItem onSelect={onExportArchive}>
                  Backup (.zip)
                </DropdownMenuItem>
              )}
              {onReset && (
                <DropdownMenuItem variant="destructive" onSelect={onReset}>
                  {copy.reset}
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      <EditorWorkspace
        tool={tool}
        setTool={setTool}
        inspector={inspector}
        canvas={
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
                  aria-label={toolsCopy.drawingSurface}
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
            <div className="canvas-tools">
              <Button
                variant="ghost"
                size="icon"
                className="size-11"
                aria-label={toolsCopy.zoomOut}
                disabled={zoom <= 0.75}
                onClick={() => setZoom(Math.max(0.75, zoom - 0.25))}
              >
                <Minus aria-hidden="true" />
              </Button>
              <Button
                variant="ghost"
                className="h-11"
                aria-label={toolsCopy.fit}
                onClick={() => setZoom(1)}
              >
                {Math.round(zoom * 100)}%
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="size-11"
                aria-label={toolsCopy.zoomIn}
                disabled={zoom >= 2}
                onClick={() => setZoom(Math.min(2, zoom + 0.25))}
              >
                <Plus aria-hidden="true" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="size-11"
                aria-label={toolsCopy.fullscreen}
                onClick={() => {
                  const result = window.document.fullscreenElement
                    ? window.document.exitFullscreen()
                    : containerRef.current?.requestFullscreen?.();
                  void result?.catch(() => undefined);
                }}
              >
                <Maximize2 aria-hidden="true" />
              </Button>
            </div>
            <p className="print-size">
              {template.sizeLabel} · {geometry.width} × {geometry.height} px ·{" "}
              {doc.dimensions.targetPpi ?? 300} PPI
            </p>
          </div>
        }
        inspectorOpen={inspectorOpen}
        setInspectorOpen={setInspectorOpen}
      />
    </div>
  );
}
