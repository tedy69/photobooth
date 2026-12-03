"use client";
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useMemo,
  useReducer,
  useRef,
  useState,
} from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { consumeStudioIntent } from "@/lib/studio-intent";
import { useLanguage } from "@/hooks/use-language";
import { message as localMessage } from "@/lib/translations/locale";
import { sessionCopy } from "@/lib/translations/session";
import { getStudioPageCopy, type StudioPageSlug } from "@/lib/translations/studio-pages";
import { getStudioActions } from "@/lib/studio-copy";
import { useCamera } from "@/hooks/use-camera";
import { usePhotoGallery } from "@/hooks/use-photo-gallery";
import { toLegacyTemplate } from "@/lib/templates";
import { getStudioTemplate } from "@/engine/composition/templates";
import { createStudioDocument } from "@/engine/composition/document";
import { useEditorStore } from "@/engine/history/command-history";
import { MAX_IMPORT_DIMENSION, PHOTO_IMPORT_ACCEPT } from "@/lib/import-utils";
import { playCountdownBeep, playShutterSound } from "@/lib/audio-cues";
import { getFilterPreset } from "@/engine/filters/presets";
import { isNeutralFilterConfig } from "@/engine/filters/pipeline";
import { LEGACY_GALLERY_KEY } from "@/storage/migration";
import { useStudioDraft } from "@/hooks/use-studio-draft";
import {
  persistWorkspaceProject,
  WorkspaceAssets,
  type WorkspaceSnapshot,
} from "@/storage/workspace";
import type { StoredProject } from "@/storage/database";
import {
  listCustomTemplates,
  saveCustomTemplate,
} from "@/storage/repositories";
import {
  delay,
  initialSession,
  samplePhotos,
  sessionReducer,
} from "@/lib/session";
import ConfirmDialog from "./confirm-dialog";
import StudioExport, {
  type ExtraExport,
  type ExportFormat,
} from "./studio-export";
import SessionFilmstrip from "@/components/camera/session-filmstrip";
import FilterCarousel from "@/components/camera/filter-carousel";
import CameraWorkspace from "@/components/camera/camera-workspace";
import CameraViewfinder from "@/components/camera/camera-viewfinder";
import CaptureControls, {
  CaptureModes,
  type CaptureKind,
} from "@/components/camera/capture-controls";
import CaptureSettings from "@/components/camera/capture-settings";
import LayoutPicker from "@/components/camera/layout-picker";
import GalleryWorkspace from "@/components/gallery/gallery-workspace";
import { Button } from "@/components/ui/button";
import StudioCommands from "@/components/studio/studio-commands";
import StudioHeader from "@/components/studio/studio-header";
import DraftRecovery from "@/components/studio/draft-recovery";
import type {
  FilterPresetId,
  StudioDocument,
  StudioTemplate,
} from "@/types/studio";

type MotionPreview = {
  blob: Blob;
  src: string;
  format: "gif" | "webm" | "mp4";
  width: number;
  height: number;
};
function EditorLoading() {
  const { t } = useLanguage();
  return <p role="status">{t.processing}</p>;
}
const Editor = dynamic(() => import("./editor"), {
  ssr: false,
  loading: EditorLoading,
});
export default function PhotoBooth({
  demo = false,
  initialTemplateId = initialSession.templateId,
  landing,
  path,
}: {
  demo?: boolean;
  initialTemplateId?: string;
  landing?: StudioPageSlug;
  path?: "/studio" | "/gallery";
}) {
  const router = useRouter();
  const { t, copy, language } = useLanguage();
  const entry = landing ? getStudioPageCopy(language, landing) : undefined;
  const actions = getStudioActions(language);
  const sessionLabels = sessionCopy[language];
  const formatPercent = new Intl.NumberFormat(language, { style: "percent" });
  const [videoRef, camera] = useCamera();
  const gallery = usePhotoGallery();
  const [session, dispatch] = useReducer(sessionReducer, {
    ...initialSession,
    templateId: initialTemplateId,
  });
  const [phase, setPhase] = useState<"capture" | "edit" | "gallery">(
    path === "/gallery" ? "gallery" : "capture",
  );
  const [mode, setMode] = useState<"camera" | "sample">("camera");
  const [mirrorOverride, setMirror] = useState<boolean | null>(null);
  const mirror = mirrorOverride ?? camera.facingMode === "user";
  const [frameRate, setFrameRate] = useState<number | undefined>();
  const [timer, setTimer] = useState(3);
  const [autoInterval, setAutoInterval] = useState(5);
  const [captureSound, setCaptureSound] = useState(false);
  const [flashEnabled, setFlashEnabled] = useState(true);
  const [showGrid, setShowGrid] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [captureKind, setCaptureKind] = useState<CaptureKind>("photo");
  const [livePreset, setLivePreset] = useState<FilterPresetId | null>(null);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [flash, setFlash] = useState(false);
  const [message, setMessage] = useState<
    "capture" | "export" | "saved" | "downloaded" | "import" | null
  >(null);
  const [importError, setImportError] = useState("");
  const [projectMessage, setProjectMessage] = useState<{
    text: string;
    error?: boolean;
  } | null>(null);
  const [projectBusy, setProjectBusy] = useState(false);
  const [customTemplates, setCustomTemplates] = useState<StudioTemplate[]>([]);
  const [builderOpen, setBuilderOpen] = useState(false);
  const [layoutOpen, setLayoutOpen] = useState(false);
  const composition = useEditorStore((state) => state.document);
  const canUndo = useEditorStore((state) => state.past.length > 0);
  const canRedo = useEditorStore((state) => state.future.length > 0);
  const { initDocument, updateDocument, clearDocument, undo, redo } =
    useEditorStore.getState();
  const [editorSources, setEditorSources] = useState<string[]>([]);
  const importInput = useRef<HTMLInputElement>(null);
  const capturePanel = useRef<HTMLElement>(null);
  const shutterButton = useRef<HTMLButtonElement>(null);
  const replacementIndex = useRef<number | null>(null);
  const [workspaceAssets] = useState(() => new WorkspaceAssets());
  const [format, setFormat] = useState<ExportFormat>("png");
  const [scale, setScale] = useState(1);
  const [exportCapabilities, setExportCapabilities] = useState({
    webp: false,
    share: false,
    fullscreen: false,
  });
  const [shareFile, setShareFile] = useState<{
    file: File;
    document: StudioDocument;
    scale: number;
    format: ExportFormat;
  } | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [dialog, setDialog] = useState<{
    message: string;
    action: () => void;
  } | null>(null);
  const [motion, setMotion] = useState<MotionPreview | null>(null);
  const [videoSupported, setVideoSupported] = useState(false);
  const [operationProgress, setOperationProgress] = useState<string | null>(null);
  const [savingMotion, setSavingMotion] = useState(false);
  const work = useRef<AbortController | null>(null);
  const exportWork = useRef<AbortController | null>(null);
  const exportLock = useRef(false);
  const studioTemplate = getStudioTemplate(session.templateId, customTemplates);
  const template = toLegacyTemplate(studioTemplate);
  const capturePreset = getFilterPreset(
    livePreset ?? studioTemplate.defaultTheme.defaultFilterId ?? "original",
  );
  const complete =
    session.photos.length === template.photoCount &&
    session.retakeIndex === null;
  const visiblePreset = complete ? getFilterPreset(session.photoPresets.at(-1) ?? capturePreset.id) : capturePreset;
  const liveFilter = useMemo(() => ({ presetId: visiblePreset.id, adjustments: visiblePreset.adjustments }), [visiblePreset]);
  const snapshot = useMemo<WorkspaceSnapshot>(
    () => ({
      templateId: session.templateId,
      photos: session.photos,
      document: composition,
      editorSources,
      sampleMode: mode === "sample",
      editing:
        phase === "edit" ||
        (phase === "gallery" && complete && Boolean(composition)),
      capturePreset: livePreset ?? undefined,
      photoPresets: session.photoPresets,
    }),
    [
      session.templateId,
      session.photos,
      session.photoPresets,
      composition,
      editorSources,
      mode,
      phase,
      complete,
      livePreset,
    ],
  );
  const draftId = demo
    ? "active-demo"
    : landing
      ? `active-${initialTemplateId}`
      : "active-studio";
  const draft = useStudioDraft(draftId, snapshot, workspaceAssets);
  const cancelCapture = useCallback(() => {
    work.current?.abort();
    work.current = null;
    setBusy(false);
    setRemaining(null);
    setFlash(false);
    setOperationProgress(null);
  }, []);
  useEffect(() => {
    const src = motion?.src;
    return () => {
      if (src) URL.revokeObjectURL(src);
    };
  }, [motion]);
  useEffect(() => {
    if (
      camera.status !== "ready" ||
      typeof HTMLCanvasElement.prototype.captureStream !== "function"
    )
      return;
    let active = true;
    void import("@/engine/animation/motion-capture")
      .then(({ detectVideoCaptureSupport }) => {
        if (active)
          setVideoSupported(
            Boolean(detectVideoCaptureSupport().preferredMimeType),
          );
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [camera.status]);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const surface = document.createElement("canvas");
      surface.width = 1;
      surface.height = 1;
      setExportCapabilities({
        webp: surface.toDataURL("image/webp").startsWith("data:image/webp"),
        share:
          typeof navigator.share === "function" &&
          typeof navigator.canShare === "function",
        fullscreen:
          document.fullscreenEnabled &&
          typeof Element.prototype.requestFullscreen === "function",
      });
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);
  useEffect(() => {
    const keydown = (event: KeyboardEvent) => {
      if (
        document.querySelector(
          '[role="dialog"], [role="alertdialog"], dialog[open]',
        )
      )
        return;
      if (event.key === "Escape" && work.current) {
        event.preventDefault();
        cancelCapture();
        return;
      }
      if (
        event.code !== "Space" ||
        event.repeat ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey
      )
        return;
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        target.closest(
          "button, a, input, textarea, select, summary, [contenteditable]",
        )
      )
        return;
      const shutter = shutterButton.current;
      if (shutter && !shutter.disabled) {
        event.preventDefault();
        shutter.click();
      }
    };
    window.addEventListener("keydown", keydown);
    return () => window.removeEventListener("keydown", keydown);
  }, [cancelCapture]);
  useEffect(() => {
    const leave = () => {
      if (document.hidden) cancelCapture();
    };
    document.addEventListener("visibilitychange", leave);
    return () => {
      document.removeEventListener("visibilitychange", leave);
      cancelCapture();
      exportWork.current?.abort();
      clearDocument();
      workspaceAssets.releaseUrls();
    };
  }, [cancelCapture, clearDocument, workspaceAssets]);
  useEffect(() => {
    const timer = setTimeout(() => {
      if (camera.status !== "ready" && mode === "camera") cancelCapture();
    }, 0);
    return () => clearTimeout(timer);
  }, [camera.status, mode, cancelCapture]);
  const reset = (templateId = session.templateId) => {
    cancelCapture();
    camera.stopCamera();
    exportWork.current?.abort();
    dispatch({ type: "reset", templateId });
    clearDocument();
    setEditorSources([]);
    if (session.photos.length || composition) void draft.discard();
    workspaceAssets.forget();
    setPhase("capture");
    setMode("camera");
    setLivePreset(null);
    setCaptureKind("photo");
    setMessage(null);
    setProjectMessage(null);
    setShareFile(null);
    setMotion(null);
  };
  const askReset = (templateId?: string) => {
    if (session.photos.length || composition)
      setDialog({
        message: copy.resetConfirm,
        action: () => reset(templateId),
      });
    else reset(templateId);
  };
  const applyRequestedCustomLayout = useEffectEvent(
    (items: StudioTemplate[]) => {
      if (path !== "/studio") return;
      const requested = new URLSearchParams(window.location.search).get(
        "template",
      );
      if (
        requested &&
        requested !== session.templateId &&
        items.some((item) => item.id === requested)
      ) {
        askReset(requested);
      }
    },
  );
  useEffect(() => {
    let active = true;
    void listCustomTemplates()
      .then((templates) => {
        if (active) {
          setCustomTemplates(templates);
          applyRequestedCustomLayout(templates);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);
  const useSamples = () => {
    cancelCapture();
    camera.stopCamera();
    setMode("sample");
    setMessage(null);
  };
  const edit = () => {
    if (!complete) return;
    cancelCapture();
    camera.stopCamera();
    const next = createStudioDocument({
      template: studioTemplate,
      locale: language,
      photos: session.photos.map((src) => ({
        src,
        assetId: crypto.randomUUID(),
      })),
      sampleMode: session.photos.some((src) => samplePhotos.includes(src)),
    });
    for (const [index, photo] of next.photos.entries()) {
      const preset = getFilterPreset(session.photoPresets[index] ?? capturePreset.id);
      photo.filters = {
        presetId: preset.id,
        adjustments: { ...preset.adjustments },
      };
    }
    if (!composition) initDocument(next);
    else if (
      session.photos.some((src, index) => src !== editorSources[index])
    ) {
      const sourcePositions = editorSources.map((src, index) => ({
        src,
        index,
      }));
      initDocument({
        ...composition,
        sampleMode: next.sampleMode,
        updatedAt: next.updatedAt,
        photos: next.photos.map((slot, index) => {
          const match = sourcePositions.findIndex(
            ({ src }) => src === session.photos[index],
          );
          if (match < 0) return slot;
          const [{ index: previousIndex }] = sourcePositions.splice(match, 1);
          const previous = composition.photos[previousIndex];
          return previous
            ? { ...previous, id: slot.id, slotId: slot.slotId }
            : slot;
        }),
      });
    }
    setEditorSources(session.photos);
    setPhase("edit");
    setMessage(null);
  };
  const openPhotoPicker = (index: number | null = session.retakeIndex) => {
    replacementIndex.current = index;
    if (importInput.current) {
      importInput.current.multiple = index === null;
      importInput.current.click();
    }
  };
  const importPhotos = async (
    files: File[],
    index: number | null,
    slotCount = template.photoCount,
  ) => {
    if (work.current || files.length === 0) return;
    const available = index === null ? slotCount - session.photos.length : 1;
    if (available <= 0) return;
    const controller = new AbortController();
    work.current = controller;
    setBusy(true);
    setMessage(null);
    const prepared: { blob: Blob; original: File }[] = [];
    const errors: string[] = [];
    const selected = files.slice(0, available);
    const number = new Intl.NumberFormat(language);
    try {
      const { processImportedPhotoFile } = await import("@/lib/import-utils");
      for (const [position, file] of selected.entries()) {
        if (controller.signal.aborted) return;
        setOperationProgress(localMessage(sessionLabels.importing, {
          number: number.format(position + 1),
          total: number.format(selected.length),
        }));
        try {
          const result = await processImportedPhotoFile(
            file,
            MAX_IMPORT_DIMENSION,
            controller.signal,
          );
          if (controller.signal.aborted) return;
          prepared.push(result);
        } catch (error) {
          if (controller.signal.aborted) return;
          const detail = language === "en" && error instanceof Error
            ? error.message
            : sessionLabels.importError;
          errors.push(`${file.name}: ${detail}`);
        }
      }
      const sources = prepared.map(({ blob, original }) => {
        const src = URL.createObjectURL(blob);
        workspaceAssets.registerImport(src, blob, original);
        return src;
      });
      if (index === null)
        dispatch({
          type: "importMany",
          srcs: sources,
          count: slotCount,
          preset: capturePreset.id,
        });
      else if (sources[0])
        dispatch({ type: "replace", index, src: sources[0], preset: capturePreset.id });
      if (sources.length && session.photos.length + sources.length >= slotCount)
        camera.stopCamera();
      if (files.length > available)
        errors.push(sessionLabels.skipped);
    } catch {
      errors.push(sessionLabels.importUnavailable);
    } finally {
      if (work.current === controller) {
        work.current = null;
        setBusy(false);
        setOperationProgress(null);
        if (errors.length) {
          setImportError(errors.join(" "));
          setMessage("import");
        }
      }
    }
  };
  const capture = async (automatic: boolean) => {
    if (
      work.current ||
      complete ||
      (mode === "camera" && camera.status !== "ready")
    )
      return;
    const controller = new AbortController();
    work.current = controller;
    const signal = controller.signal;
    setBusy(true);
    setMessage(null);
    const count =
      session.retakeIndex !== null
        ? 1
        : automatic
          ? template.photoCount - session.photos.length
          : 1;
    try {
      for (let i = 0; i < count; i++) {
        const seconds = i === 0 ? timer : autoInterval;
        for (let second = seconds; second > 0; second--) {
          setRemaining(second);
          if (captureSound) playCountdownBeep(second === 1);
          await delay(1000, signal);
        }
        setRemaining(null);
        if (signal.aborted) return;
        const photo =
          mode === "sample"
            ? samplePhotos[
                (session.retakeIndex ?? session.photos.length + i) %
                  samplePhotos.length
              ]
            : camera.capturePhoto(mirror);
        if (!photo) {
          setMessage("capture");
          return;
        }
        dispatch({ type: "capture", src: photo, count: template.photoCount, preset: capturePreset.id });
        if (captureSound) playShutterSound();
        if (flashEnabled) setFlash(true);
        await delay(140, signal);
        setFlash(false);
      }
      if (automatic || session.photos.length + count >= template.photoCount)
        camera.stopCamera();
    } catch {
      if (!signal.aborted) setMessage("capture");
    } finally {
      if (work.current === controller) {
        work.current = null;
        setBusy(false);
        setRemaining(null);
        setFlash(false);
      }
    }
  };
  const runExport = async (action: (signal: AbortSignal) => Promise<void>) => {
    if (!composition || exportLock.current) return;
    exportLock.current = true;
    const controller = new AbortController();
    exportWork.current = controller;
    setExporting(true);
    setMessage(null);
    try {
      await action(controller.signal);
    } catch {
      if (!controller.signal.aborted) setMessage("export");
    } finally {
      if (exportWork.current === controller) {
        exportLock.current = false;
        setExporting(false);
        exportWork.current = null;
      }
    }
  };
  const captureMotion = async (type: "gif" | "video") => {
    const video = camera.getVideoElement();
    if (camera.status !== "ready" || !video || work.current) return;
    const controller = new AbortController();
    const { signal } = controller;
    work.current = controller;
    setBusy(true);
    setMessage(null);
    try {
      for (let second = timer; second > 0; second--) {
        setRemaining(second);
        if (captureSound) playCountdownBeep(second === 1);
        await delay(1000, signal);
      }
      setRemaining(null);
      if (captureSound) playShutterSound();
      const max = type === "gif" || !isNeutralFilterConfig(liveFilter) ? 480 : 720;
      const ratio = max / Math.max(video.videoWidth, video.videoHeight);
      const width = Math.max(2, Math.round((video.videoWidth * ratio) / 2) * 2);
      const height = Math.max(
        2,
        Math.round((video.videoHeight * ratio) / 2) * 2,
      );
      let blob: Blob;
      let format: MotionPreview["format"];
      if (type === "gif") {
        const { captureGifFramesFromVideo, encodeRgbaFramesToGif } =
          await import("@/engine/animation/gif-encoder");
        const frames = await captureGifFramesFromVideo({
          video,
          width,
          height,
          mirror,
          signal,
          durationMs: 2000,
          filter: liveFilter,
          fps: 8,
          onCaptureProgress: (progress) =>
            setOperationProgress(`Capturing GIF · ${Math.round(progress * 100)}%`),
        });
        blob = await encodeRgbaFramesToGif(frames, {
          width,
          height,
          fps: 8,
          quality: "standard",
          playbackMode: "loop",
          signal,
          onProgress: (progress) =>
            setOperationProgress(localMessage(sessionLabels.encoding, { progress: formatPercent.format(progress) })),
        });
        format = "gif";
      } else {
        const { recordMotionClipFromVideo } = await import(
          "@/engine/animation/motion-capture"
        );
        setOperationProgress(sessionLabels.recording);
        const result = await recordMotionClipFromVideo({
          video,
          width,
          height,
          mirror,
          signal,
          durationMs: 3000,
          filter: liveFilter,
          boomerang: false,
        });
        blob = result.blob;
        format = result.extension;
      }
      signal.throwIfAborted();
      setMotion({
        blob,
        src: URL.createObjectURL(blob),
        format,
        width,
        height,
      });
      camera.stopCamera();
    } catch {
      if (!signal.aborted) setMessage("capture");
    } finally {
      if (work.current === controller) cancelCapture();
    }
  };
  const saveMotion = async () => {
    if (!motion || savingMotion) return;
    setSavingMotion(true);
    setMessage(null);
    try {
      const saved = await gallery.saveBlobToGallery({
        blob: motion.blob,
        format: motion.format,
        width: motion.width,
        height: motion.height,
        kind: motion.format === "gif" ? "gif" : "video",
        title: motion.format === "gif" ? sessionLabels.cameraGif : sessionLabels.clip,
      });
      if (saved) setMessage("saved");
      else setMessage("export");
    } finally {
      setSavingMotion(false);
    }
  };
  const exportPhoto = (destination: "download" | "gallery") => {
    if (!composition) return;
    void runExport(async (signal) => {
      const { exportStudioDocumentBlob } = await import(
        "@/engine/rendering/fabric-renderer"
      );
      const outputFormat = destination === "gallery" ? "png" : format;
      const { blob, width, height } = await exportStudioDocumentBlob(
        composition,
        {
          format: outputFormat,
          signal,
          multiplier: destination === "gallery" ? 1 : scale,
          customTemplates,
        },
      );
      if (signal.aborted) return;
      if (destination === "gallery") {
        const stickerCount = composition.layers.filter(
          (layer) => layer.type === "sticker",
        ).length;
        const saved = await gallery.saveBlobToGallery({
          blob,
          width,
          height,
          format: outputFormat,
          title: composition.name,
          templateId: composition.templateId,
          metadata: {
            hasStickers: stickerCount > 0,
            stickerCount,
            sample: composition.sampleMode,
          },
        });
        if (saved && !signal.aborted) setMessage("saved");
      } else {
        const { downloadBlob } = await import("@/lib/composition");
        if (signal.aborted) return;
        downloadBlob(
          blob,
          `photobooth-${Date.now()}.${format === "jpeg" ? "jpg" : format}`,
        );
        setMessage("downloaded");
      }
    });
  };
  const exportExtra = (output: ExtraExport) => {
    if (!composition) return;
    void runExport(async (signal) => {
      const { downloadBlob } = await import("@/lib/composition");
      let blob: Blob;
      let extension: string;
      if (output.kind === "share") {
        const { exportStudioDocumentBlob } = await import(
          "@/engine/rendering/fabric-renderer"
        );
        const result = await exportStudioDocumentBlob(composition, {
          signal,
          format,
          multiplier: scale,
          customTemplates,
        });
        signal.throwIfAborted();
        const file = new File(
          [result.blob],
          `photobooth-${Date.now()}.${format === "jpeg" ? "jpg" : format}`,
          { type: result.blob.type },
        );
        if (!navigator.canShare({ files: [file] }))
          throw new Error("This browser cannot share the selected image");
        setShareFile({ file, document: composition, format, scale });
        return;
      }
      if (output.kind === "pdf") {
        const { exportPrintReadyPdf } = await import(
          "@/engine/export/exporter"
        );
        blob = await exportPrintReadyPdf(composition, output.options, {
          signal,
          customTemplates,
        });
        extension = "pdf";
      } else if (output.kind === "gif") {
        const { createAnimatedGifFromPhotos } = await import(
          "@/engine/animation/gif-encoder"
        );
        blob = await createAnimatedGifFromPhotos(composition.photos, {
          width: 480,
          height: 480,
          quality: "standard",
          fps: output.fps,
          playbackMode: output.playback,
          signal,
        });
        extension = "gif";
      } else {
        const { exportOriginalPhotos } = await import(
          "@/engine/export/exporter"
        );
        blob = await exportOriginalPhotos(
          session.photos,
          workspaceAssets,
          signal,
        );
        extension = "zip";
      }
      signal.throwIfAborted();
      downloadBlob(blob, `photobooth-${Date.now()}.${extension}`);
      setMessage("downloaded");
    });
  };
  const preparedShare =
    shareFile?.document === composition &&
    shareFile?.scale === scale &&
    shareFile.format === format
      ? shareFile.file
      : null;
  const sharePreparedFile = async () => {
    if (!preparedShare) return;
    setMessage(null);
    try {
      await navigator.share({ files: [preparedShare] });
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError"))
        setMessage("export");
    }
  };
  const openGallery = () => {
    cancelCapture();
    camera.stopCamera();
    setPhase("gallery");
    setMessage(null);
    setProjectMessage(null);
    if (path === "/studio") router.push("/gallery", { scroll: false });
  };
  const returnToStudio = () => {
    setPhase(composition && complete ? "edit" : "capture");
    if (path === "/gallery") router.push("/studio", { scroll: false });
  };
  const applyWorkspace = (workspace: WorkspaceSnapshot) => {
    cancelCapture();
    camera.stopCamera();
    dispatch({
      type: "restore",
      templateId: workspace.templateId,
      photos: workspace.photos,
      photoPresets: workspace.photoPresets ?? workspace.document?.photos.map((photo) => photo.filters.presetId),
    });
    setEditorSources(workspace.editorSources);
    if (workspace.document) initDocument(workspace.document);
    else clearDocument();
    setPhase(workspace.editing ? "edit" : "capture");
    setMode(workspace.sampleMode ? "sample" : "camera");
    setLivePreset(workspace.capturePreset ?? null);
    setMessage(null);
    setProjectMessage(null);
    draft.accept();
    if (path === "/gallery") router.push("/studio", { scroll: false });
  };
  const saveProject = async () => {
    if (!composition || projectBusy) return;
    setProjectBusy(true);
    setProjectMessage(null);
    try {
      const thumbnail = await import("@/engine/rendering/fabric-renderer")
        .then(({ exportStudioDocumentBlob }) =>
          exportStudioDocumentBlob(composition, {
            format: "png",
            multiplier: 0.25,
            customTemplates,
          }),
        )
        .then((result) => result.blob)
        .catch(() => undefined);
      await persistWorkspaceProject(
        snapshot,
        workspaceAssets,
        undefined,
        thumbnail,
      );
      setProjectMessage({ text: actions.projectSaved });
      void gallery.load();
    } catch {
      setProjectMessage({
        text: sessionLabels.saveError,
        error: true,
      });
    } finally {
      setProjectBusy(false);
    }
  };
  const downloadProjectBackup = () => {
    void runExport(async (signal) => {
      const [{ exportProjectArchive }, { downloadBlob }] = await Promise.all([
        import("@/storage/project-archive"),
        import("@/lib/composition"),
      ]);
      const blob = await exportProjectArchive(
        snapshot,
        workspaceAssets,
        studioTemplate,
      );
      signal.throwIfAborted();
      downloadBlob(blob, `photobooth-${Date.now()}.photobooth.zip`);
      setMessage("downloaded");
    });
  };
  const openArchive = async (file: File) => {
    setProjectBusy(true);
    setProjectMessage(null);
    try {
      const { importProjectArchive } = await import(
        "@/storage/project-archive"
      );
      const result = await importProjectArchive(file, workspaceAssets);
      if (result.customTemplate) {
        const template = result.customTemplate;
        setCustomTemplates((items) => [...items, template]);
      }
      applyWorkspace(result.snapshot);
      setProjectMessage({ text: sessionLabels.archiveImported });
      void gallery.load();
    } catch (error) {
      const detail = language === "en" && error instanceof Error ? error.message.split("\n")[0].slice(0, 180) : "";
      setProjectMessage({
        text: `${sessionLabels.archiveError} ${detail}`.trim(),
        error: true,
      });
    } finally {
      setProjectBusy(false);
    }
  };
  const openProject = async (project: StoredProject) => {
    setProjectBusy(true);
    setProjectMessage(null);
    try {
      applyWorkspace(
        await workspaceAssets.hydrate({
          id: project.id,
          templateId: project.templateId,
          photos: [],
          document: project.document,
          sampleMode: project.document.sampleMode,
          editing: true,
          updatedAt: project.updatedAt,
        }),
      );
    } catch {
      setProjectMessage({
        text: sessionLabels.openError,
        error: true,
      });
    } finally {
      setProjectBusy(false);
    }
  };
  const downloadLegacyGallery = async () => {
    try {
      const raw = localStorage.getItem(LEGACY_GALLERY_KEY);
      if (!raw) return;
      const { downloadBlob } = await import("@/lib/composition");
      downloadBlob(
        new Blob([raw], { type: "application/json" }),
        "photobooth-legacy-gallery.json",
      );
    } catch {
      setMessage("export");
    }
  };
  const retake = (index: number) => {
    cancelCapture();
    camera.stopCamera();
    dispatch({ type: "retake", index });
    setPhase("capture");
    setMessage(null);
  };
  const syncEntry = useEffectEvent(() => {
    if (path === "/gallery") {
      openGallery();
      return;
    }
    if (path !== "/studio") return;
    if (phase === "gallery") returnToStudio();
    const query = new URLSearchParams(window.location.search);
    const templateId = query.get("template");
    if (query.has("builder") && phase === "capture") {
      setBuilderOpen(true);
      setLayoutOpen(true);
    }
    if (
      templateId &&
      templateId !== session.templateId &&
      getStudioTemplate(templateId, customTemplates).id === templateId
    ) {
      askReset(templateId);
    }
    const intent = consumeStudioIntent();
    if (intent?.type === "camera") void camera.startCamera({ frameRate });
    if (intent?.type === "import" && session.photos.length === 0) {
      const recommended =
        ["1x1", "2x1-strip", "3x1", "4x1", "2x3", "2x3"][
          intent.files.length - 1
        ] ?? (intent.files.length <= 9 ? "grid-3x3" : "grid-3x4");
      const requested = getStudioTemplate(recommended);
      dispatch({ type: "reset", templateId: requested.id });
      void importPhotos(intent.files, null, requested.photoCount);
    }
  });
  useEffect(() => {
    if (!path) return;
    const timer = window.setTimeout(() => syncEntry(), 0);
    return () => window.clearTimeout(timer);
  }, [path]);
  const status =
    mode === "sample"
      ? copy.sampleLabel
      : camera.status === "ready"
        ? copy.ready
        : camera.status === "requesting"
          ? copy.requesting
          : copy.off;
  const cameraReady = mode === "camera" && camera.status === "ready";
  const captureChoices: CaptureKind[] = ["photo"];
  if (session.retakeIndex === null) {
    if (template.photoCount > 1) captureChoices.push("strip");
    if (cameraReady) captureChoices.push("gif");
    if (cameraReady && videoSupported) captureChoices.push("video");
  }
  const shutterLabel =
    session.retakeIndex !== null
      ? t.retake
      : captureKind === "strip"
        ? sessionLabels.strip
        : cameraReady && captureKind === "gif"
          ? sessionLabels.gif
          : cameraReady && captureKind === "video"
            ? sessionLabels.video
            : t.takePhoto;
  return (
    <div className="studio-shell" data-phase={phase}>
      <StudioHeader
        phase={phase}
        title={
          phase === "edit"
            ? language === "en"
              ? "Edit your strip"
              : copy.editTitle
            : phase === "gallery"
              ? t.gallery
              : (entry?.title ?? (path ? copy.studio : copy.headline))
        }
        description={
          phase === "capture" ? (demo ? copy.demoIntro : entry?.intro) : undefined
        }
        galleryCount={gallery.galleryTotal}
        onStudio={returnToStudio}
        onGallery={openGallery}
      >
        <StudioCommands
          actions={[
            ...(phase === "gallery"
              ? [{ label: copy.studio, run: returnToStudio }]
              : [{ label: t.gallery, run: openGallery }]),
            ...(phase === "capture" && !busy
              ? [
                  ...(!complete
                    ? [
                        {
                          label: actions.importPhotos,
                          run: () => openPhotoPicker(),
                        },
                      ]
                    : []),
                  ...(mode === "camera" &&
                  camera.status !== "ready" &&
                  camera.status !== "requesting"
                    ? [
                        {
                          label: copy.enable,
                          run: () => void camera.startCamera({ frameRate }),
                        },
                      ]
                    : []),
                  ...(camera.status === "ready" || mode === "sample"
                    ? [
                        {
                          label: t.takePhoto,
                          shortcut: "Space",
                          run: () => shutterButton.current?.click(),
                        },
                      ]
                    : []),
                ]
              : []),
            ...(phase === "edit" && !exporting
              ? [
                  ...(canUndo
                    ? [
                        {
                          label: actions.undo,
                          shortcut: "Ctrl/⌘ Z",
                          run: undo,
                        },
                      ]
                    : []),
                  ...(canRedo
                    ? [
                        {
                          label: actions.redo,
                          shortcut: "Ctrl/⌘ Shift Z",
                          run: redo,
                        },
                      ]
                    : []),
                  ...(gallery.loaded && !projectBusy
                    ? [
                        {
                          label: actions.saveProject,
                          shortcut: "Ctrl/⌘ S",
                          run: () => void saveProject(),
                        },
                      ]
                    : []),
                  { label: "Export", run: () => setExportOpen(true) },
                ]
              : []),
          ]}
        />
      </StudioHeader>
      <DraftRecovery
        candidate={Boolean(draft.candidate)}
        unavailable={draft.status === "error" && !gallery.error}
        disabled={busy || exporting}
        onResume={() => {
          if (draft.candidate) applyWorkspace(draft.candidate);
        }}
        onDiscard={() => void draft.discard()}
        onRetry={draft.retryStorage}
      />
      {projectMessage && (
        <p
          className={`feedback ${projectMessage.error ? "error" : ""}`}
          role={projectMessage.error ? "alert" : "status"}
        >
          {projectMessage.text}
        </p>
      )}
      {message && (
        <p
          className={`feedback ${message === "capture" || message === "export" || message === "import" ? "error" : ""}`}
          role={
            message === "capture" ||
            message === "export" ||
            message === "import"
              ? "alert"
              : "status"
          }
        >
          {message === "capture"
            ? copy.captureError
            : message === "export"
              ? copy.exportError
              : message === "import"
                ? importError
                : message === "saved"
                  ? t.photoSaved
                  : t.downloadStarted}
        </p>
      )}
      {phase === "capture" && (
        <CameraWorkspace
          label={t.camera}
          panelRef={capturePanel}
          onDropPhotos={(files) =>
            void importPhotos(files, session.retakeIndex)
          }
          viewfinder={
            <CameraViewfinder
              videoRef={videoRef}
              ready={cameraReady}
              requesting={camera.status === "requesting"}
              error={camera.error ? copy.errors[camera.error] : undefined}
              sample={
                mode === "sample"
                  ? samplePhotos[
                      (session.retakeIndex ?? session.photos.length) %
                        samplePhotos.length
                    ]
                  : undefined
              }
              captured={complete ? session.photos.at(-1) : undefined}
              flash={flash}
              grid={showGrid}
              frame={camera.negotiatedResolution}
              cropSlot={studioTemplate.geometry.slots[session.retakeIndex ?? Math.min(session.photos.length, template.photoCount - 1)]}
              mirror={mirror}
              filter={liveFilter}
              remaining={remaining}
              onEnable={() => {
                setMessage(null);
                void camera.startCamera({ frameRate });
              }}
              onCancel={camera.stopCamera}
              onUpload={() => openPhotoPicker()}
              onDemo={useSamples}
              toolbar={
                <div className="stage-toolbar viewfinder-toolbar">
                  <LayoutPicker
                    open={layoutOpen}
                    setOpen={setLayoutOpen}
                    current={studioTemplate}
                    busy={busy}
                    customTemplates={customTemplates}
                    showBuilder={builderOpen}
                    setShowBuilder={setBuilderOpen}
                    onSelect={askReset}
                    onSave={
                      gallery.loaded && !gallery.error
                        ? async (newTemplate) => {
                            await saveCustomTemplate(newTemplate);
                            setCustomTemplates((items) => [
                              ...items,
                              newTemplate,
                            ]);
                          }
                        : undefined
                    }
                  />
                  <div className="viewfinder-telemetry">
                    <span
                      className={
                        mode === "sample"
                          ? "viewfinder-status sample-label"
                          : "viewfinder-status"
                      }
                      data-ready={cameraReady}
                    >
                      {complete ? t.photoComplete : status}
                    </span>
                    <span>
                      {copy.progress}{" "}
                      {session.retakeIndex !== null
                        ? session.retakeIndex + 1
                        : Math.min(
                            session.photos.length + 1,
                            template.photoCount,
                          )}{" "}
                      / {template.photoCount}
                    </span>
                  </div>
                  <CaptureSettings
                    open={settingsOpen}
                    onOpenChange={setSettingsOpen}
                    camera={camera}
                    cameraReady={cameraReady}
                    isSample={mode === "sample"}
                    disabled={busy}
                    multiShot={template.photoCount > 1}
                    preferences={{
                      autoInterval,
                      mirror,
                      grid: showGrid,
                      sound: captureSound,
                      flash: flashEnabled,
                    }}
                    onPreferencesChange={(changes) => {
                      if (changes.autoInterval !== undefined)
                        setAutoInterval(changes.autoInterval);
                      if (changes.mirror !== undefined)
                        setMirror(changes.mirror);
                      if (changes.grid !== undefined) setShowGrid(changes.grid);
                      if (changes.sound !== undefined)
                        setCaptureSound(changes.sound);
                      if (changes.flash !== undefined)
                        setFlashEnabled(changes.flash);
                    }}
                    frameRate={frameRate}
                    setFrameRate={setFrameRate}
                    fullscreen={exportCapabilities.fullscreen}
                    onToggleFullscreen={() => {
                      const request = document.fullscreenElement
                        ? document.exitFullscreen()
                        : capturePanel.current?.requestFullscreen();
                      void request?.catch(() => setMessage("capture"));
                    }}
                    videoSupported={videoSupported}
                    onRecord={(kind) => void captureMotion(kind)}
                  />
                </div>
              }
            />
          }
          controls={
            <CaptureControls
              busy={busy}
              ready={mode === "sample" || cameraReady}
              retaking={session.retakeIndex !== null}
              complete={complete}
              hasSession={session.photos.length > 0 || mode === "sample"}
              isMotion={captureKind === "gif" || captureKind === "video"}
              shutterLabel={shutterLabel}
              shutterRef={shutterButton}
              timer={timer}
              setTimer={setTimer}
              onImport={() => openPhotoPicker()}
              onSwitchCamera={
                cameraReady && camera.devices.length > 1
                  ? () => void camera.switchFacingMode(frameRate)
                  : undefined
              }
              onShutter={() => {
                if (
                  session.retakeIndex === null &&
                  cameraReady &&
                  (captureKind === "gif" || captureKind === "video")
                )
                  void captureMotion(captureKind);
                else void capture(captureKind === "strip");
              }}
              onCancel={cancelCapture}
              onReview={edit}
              onReset={() => askReset()}
            />
          }
          modes={
            !complete && (
              <CaptureModes
                value={captureKind}
                choices={captureChoices}
                disabled={busy}
                onChange={setCaptureKind}
              />
            )
          }
          photos={
            <SessionFilmstrip
              session={session}
              count={template.photoCount}
              busy={busy}
              filter={liveFilter}
              retake={retake}
              replace={openPhotoPicker}
              reorder={(fromIndex, toIndex) =>
                dispatch({ type: "reorder", fromIndex, toIndex })
              }
            />
          }
        >
          <input
            hidden
            type="file"
            ref={importInput}
            accept={PHOTO_IMPORT_ACCEPT}
            onChange={(event) => {
              const files = Array.from(event.currentTarget.files ?? []);
              event.currentTarget.value = "";
              void importPhotos(files, replacementIndex.current);
            }}
          />
          {operationProgress && (
            <p className="quiet-note" role="status">
              {operationProgress}
            </p>
          )}
          {motion && (
            <section className="motion-preview" aria-label={sessionLabels.clip}>
              {motion.format === "gif" ? (
                <img src={motion.src} alt={sessionLabels.recordedGif} />
              ) : (
                <video
                  src={motion.src}
                  controls
                  playsInline
                  aria-label={sessionLabels.clip}
                />
              )}
              <div className="action-row">
                <Button asChild variant="outline">
                  <a
                    href={motion.src}
                    download={`photobooth-motion.${motion.format}`}
                  >
                    {t.download} {motion.format.toUpperCase()}
                  </a>
                </Button>
                <Button
                  disabled={!gallery.loaded || savingMotion}
                  onClick={() => void saveMotion()}
                >
                  {t.saveToGallery}
                </Button>
                <Button variant="ghost" onClick={() => setMotion(null)}>
                  {copy.close}
                </Button>
              </div>
            </section>
          )}
          {!complete && (
            <FilterCarousel
              label={actions.previewFilter}
              value={capturePreset.id}
              onChange={setLivePreset}
              disabled={busy || session.photos.length > 0}
            />
          )}
        </CameraWorkspace>
      )}
      {phase === "edit" && composition && (
        <>
          <Editor
            document={composition}
            onChange={updateDocument}
            canUndo={canUndo}
            canRedo={canRedo}
            onUndo={undo}
            onRedo={redo}
            onSaveProject={
              projectBusy || !gallery.loaded
                ? undefined
                : () => void saveProject()
            }
            onExportArchive={exporting ? undefined : downloadProjectBackup}
            onExport={() => setExportOpen(true)}
            onRetake={() => {
              setPhase("capture");
              setMessage(null);
            }}
            onReset={exporting ? undefined : () => askReset()}
            customTemplates={customTemplates}
          />
          <div className="export-bar export-quick-actions">
            <Button
              variant="ghost"
              className="h-11"
              disabled={exporting || !gallery.loaded || gallery.error}
              onClick={() => exportPhoto("gallery")}
            >
              {t.saveToGallery}
            </Button>
            <Button
              variant="ghost"
              className="h-11"
              disabled={exporting}
              onClick={() => exportPhoto("download")}
            >
              {t.downloadStrip}
            </Button>
            {exporting && !exportOpen && (
              <Button
                variant="outline"
                onClick={() => exportWork.current?.abort()}
              >
                Cancel export
              </Button>
            )}
          </div>
          {exportOpen && (
            <StudioExport
              open={exportOpen}
              onOpenChange={setExportOpen}
              doc={composition}
              templates={customTemplates}
              disabled={exporting}
              photoCount={session.photos.length}
              format={format}
              setFormat={setFormat}
              scale={scale}
              setScale={setScale}
              webp={exportCapabilities.webp}
              shareAvailable={exportCapabilities.share}
              preparedShare={Boolean(preparedShare)}
              canSave={gallery.loaded && !gallery.error}
              onSave={() => exportPhoto("gallery")}
              onDownload={() => exportPhoto("download")}
              onBackup={downloadProjectBackup}
              onExport={exportExtra}
              onShare={() => void sharePreparedFile()}
              onCancel={() => exportWork.current?.abort()}
            />
          )}
          <p className="quiet-note" aria-live="polite">
            {draft.status === "saving"
              ? actions.draftSaving
              : draft.status === "saved"
                ? actions.draftSaved
                : ""}
          </p>
          {gallery.error && (
            <div className="feedback error" role="alert">
              <p>{copy.galleryError}</p>
              <button onClick={gallery.load}>{copy.storageRetry}</button>
            </div>
          )}
        </>
      )}
      {phase === "gallery" && (
        <GalleryWorkspace
          gallery={gallery}
          projectBusy={projectBusy || exporting}
          onImport={(file) => {
            if (session.photos.length)
              setDialog({
                message: sessionLabels.replaceWithArchive,
                action: () => void openArchive(file),
              });
            else void openArchive(file);
          }}
          onOpen={(project) => {
            if (session.photos.length)
              setDialog({
                message: sessionLabels.replaceWithProject,
                action: () => void openProject(project),
              });
            else void openProject(project);
          }}
          onConfirm={(message, action) => setDialog({ message, action })}
          onReturn={returnToStudio}
          onLegacyBackup={() => void downloadLegacyGallery()}
        />
      )}
      {dialog && (
        <ConfirmDialog
          message={dialog.message}
          onConfirm={dialog.action}
          onClose={() => setDialog(null)}
        />
      )}
    </div>
  );
}
