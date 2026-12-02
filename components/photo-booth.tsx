"use client";
import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from "react";
import dynamic from "next/dynamic";
import { useLanguage } from "@/hooks/use-language";
import { getStudioActions } from "@/lib/studio-copy";
import { useCamera } from "@/hooks/use-camera";
import { usePhotoGallery, type GalleryPhoto } from "@/hooks/use-photo-gallery";
import { templates, toLegacyTemplate } from "@/lib/templates";
import { getStudioTemplate } from "@/engine/composition/templates";
import { createStudioDocument } from "@/engine/composition/document";
import { useEditorStore } from "@/engine/history/command-history";
import { SUPPORTED_IMPORT_MIMES } from "@/lib/import-utils";
import {
  RESOLUTION_CONSTRAINTS,
  type ResolutionPreset,
} from "@/lib/camera-utils";
import { playCountdownBeep, playShutterSound } from "@/lib/audio-cues";
import { FILTER_PRESETS, getFilterPreset } from "@/engine/filters/presets";
import { filterConfigToCss } from "@/engine/filters/pipeline";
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
import TemplateSelector from "./template-selector";
import StripPreview from "./strip-preview";
import ConfirmDialog from "./confirm-dialog";
import StudioExport, { type ExtraExport } from "./studio-export";
import OfflineStatus from "./offline-status";
import CameraHardware from "./camera-hardware";
import type {
  FilterPresetId,
  StudioDocument,
  StudioTemplate,
} from "@/types/studio";

type ExportFormat = "png" | "jpeg" | "webp";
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
  title,
  intro,
}: {
  demo?: boolean;
  initialTemplateId?: string;
  title?: string;
  intro?: string;
}) {
  const { t, copy, language } = useLanguage();
  const actions = getStudioActions(language);
  const [videoRef, camera] = useCamera();
  const gallery = usePhotoGallery();
  const [session, dispatch] = useReducer(sessionReducer, {
    ...initialSession,
    templateId: initialTemplateId,
  });
  const [phase, setPhase] = useState<"capture" | "edit" | "gallery">("capture");
  const [mode, setMode] = useState<"camera" | "sample">("camera");
  const [mirror, setMirror] = useState(true);
  const [frameRate, setFrameRate] = useState<number | undefined>();
  const [timer, setTimer] = useState(3);
  const [autoInterval, setAutoInterval] = useState(5);
  const [captureSound, setCaptureSound] = useState(false);
  const [flashEnabled, setFlashEnabled] = useState(true);
  const [showGrid, setShowGrid] = useState(false);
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
  const composition = useEditorStore((state) => state.document);
  const canUndo = useEditorStore((state) => state.past.length > 0);
  const canRedo = useEditorStore((state) => state.future.length > 0);
  const { initDocument, updateDocument, clearDocument, undo, redo } =
    useEditorStore.getState();
  const [editorSources, setEditorSources] = useState<string[]>([]);
  const importInput = useRef<HTMLInputElement>(null);
  const archiveInput = useRef<HTMLInputElement>(null);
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
  const [dialog, setDialog] = useState<{
    message: string;
    action: () => void;
  } | null>(null);
  const [viewPhoto, setViewPhoto] = useState<GalleryPhoto | null>(null);
  const [motion, setMotion] = useState<MotionPreview | null>(null);
  const [videoSupported, setVideoSupported] = useState(false);
  const [motionProgress, setMotionProgress] = useState<string | null>(null);
  const [savingMotion, setSavingMotion] = useState(false);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [gallerySearch, setGallerySearch] = useState("");
  const [gallerySearchApplied, setGallerySearchApplied] = useState("");
  const [storageFeedback, setStorageFeedback] = useState("");
  const work = useRef<AbortController | null>(null);
  const exportWork = useRef<AbortController | null>(null);
  const exportLock = useRef(false);
  const studioTemplate = getStudioTemplate(session.templateId, customTemplates);
  const template = toLegacyTemplate(studioTemplate);
  const capturePreset = getFilterPreset(
    livePreset ?? studioTemplate.defaultTheme.defaultFilterId ?? "original",
  );
  const liveFilter = filterConfigToCss({
    presetId: capturePreset.id,
    adjustments: capturePreset.adjustments,
  });
  const complete =
    session.photos.length === template.photoCount &&
    session.retakeIndex === null;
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
    }),
    [
      session.templateId,
      session.photos,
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
    : title
      ? `active-${initialTemplateId}`
      : "active-studio";
  const draft = useStudioDraft(draftId, snapshot, workspaceAssets);
  const cancelCapture = useCallback(() => {
    work.current?.abort();
    work.current = null;
    setBusy(false);
    setRemaining(null);
    setFlash(false);
    setMotionProgress(null);
  }, []);
  useEffect(() => {
    let active = true;
    void listCustomTemplates()
      .then((templates) => {
        if (active) setCustomTemplates(templates);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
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
      if (document.querySelector("dialog[open]")) return;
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
      photos: session.photos.map((src) => ({
        src,
        assetId: crypto.randomUUID(),
      })),
      sampleMode: session.photos.some((src) => samplePhotos.includes(src)),
    });
    for (const photo of next.photos) {
      photo.filters = {
        presetId: capturePreset.id,
        adjustments: { ...capturePreset.adjustments },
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
  const importPhotos = async (files: File[], index: number | null) => {
    if (work.current || files.length === 0) return;
    const available =
      index === null ? template.photoCount - session.photos.length : 1;
    if (available <= 0) return;
    const controller = new AbortController();
    work.current = controller;
    setBusy(true);
    setMessage(null);
    const sources: string[] = [];
    const errors: string[] = [];
    try {
      const { processImportedPhotoFile } = await import("@/lib/import-utils");
      for (const file of files.slice(0, available)) {
        if (controller.signal.aborted) return;
        try {
          const result = await processImportedPhotoFile(file);
          if (controller.signal.aborted) return;
          const src = URL.createObjectURL(result.blob);
          workspaceAssets.registerImport(src, result.blob, file);
          sources.push(src);
        } catch (error) {
          errors.push(
            `${file.name}: ${error instanceof Error ? error.message : "Could not import this photo."}`,
          );
        }
      }
      if (index === null)
        dispatch({
          type: "importMany",
          srcs: sources,
          count: template.photoCount,
        });
      else if (sources[0])
        dispatch({ type: "replace", index, src: sources[0] });
      if (
        sources.length &&
        session.photos.length + sources.length >= template.photoCount
      )
        camera.stopCamera();
      if (files.length > available)
        errors.push(
          "Extra files were skipped because the layout has no more open slots.",
        );
    } catch {
      errors.push("Photo import is unavailable. Please retry.");
    } finally {
      if (work.current === controller) {
        work.current = null;
        setBusy(false);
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
        dispatch({ type: "capture", src: photo, count: template.photoCount });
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
      const max = type === "gif" ? 480 : 720;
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
          fps: 8,
          onCaptureProgress: (progress) =>
            setMotionProgress(`Capturing GIF · ${Math.round(progress * 100)}%`),
        });
        blob = await encodeRgbaFramesToGif(frames, {
          width,
          height,
          fps: 8,
          quality: "standard",
          playbackMode: "loop",
          signal,
          onProgress: (progress) =>
            setMotionProgress(`Preparing GIF · ${Math.round(progress * 100)}%`),
        });
        format = "gif";
      } else {
        const { recordMotionClipFromVideo } = await import(
          "@/engine/animation/motion-capture"
        );
        setMotionProgress("Recording a 3-second clip…");
        const result = await recordMotionClipFromVideo({
          video,
          width,
          height,
          mirror,
          signal,
          durationMs: 3000,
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
        title: motion.format === "gif" ? "Camera GIF" : "Motion clip",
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
        blob = await createAnimatedGifFromPhotos(session.photos, {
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
  };
  const applyWorkspace = (workspace: WorkspaceSnapshot) => {
    cancelCapture();
    camera.stopCamera();
    dispatch({
      type: "restore",
      templateId: workspace.templateId,
      photos: workspace.photos,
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
  };
  const saveProject = async () => {
    if (!composition || projectBusy) return;
    setProjectBusy(true);
    setProjectMessage(null);
    try {
      await persistWorkspaceProject(snapshot, workspaceAssets);
      setProjectMessage({ text: actions.projectSaved });
      void gallery.load();
    } catch {
      setProjectMessage({
        text: "Could not save the project. Check browser storage, then retry.",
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
      setProjectMessage({ text: "Project imported and saved on this device." });
      void gallery.load();
    } catch (error) {
      const detail = error instanceof Error ? error.message.split("\n")[0] : "";
      setProjectMessage({
        text: `Could not import the project. ${detail.slice(0, 180)}`,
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
        text: "Could not open this project. Its saved data is still on this device.",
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
  const status =
    mode === "sample"
      ? copy.sampleLabel
      : camera.status === "ready"
        ? copy.ready
        : camera.status === "requesting"
          ? copy.requesting
          : copy.off;
  return (
    <div className="studio-shell">
      <OfflineStatus />
      <div className="studio-heading">
        <div>
          <h1>
            {phase === "edit"
              ? copy.editTitle
              : phase === "gallery"
                ? t.gallery
                : (title ?? copy.headline)}
          </h1>
          <p>
            {phase === "edit"
              ? copy.editHelp
              : phase === "gallery"
                ? copy.emptyHelp
                : demo
                  ? copy.demoIntro
                  : (intro ?? copy.intro)}
          </p>
        </div>
        <div className="session-nav">
          <button
            type="button"
            aria-pressed={phase !== "gallery"}
            onClick={() =>
              setPhase(composition && complete ? "edit" : "capture")
            }
          >
            {copy.studio}
          </button>
          <button
            type="button"
            aria-pressed={phase === "gallery"}
            onClick={openGallery}
          >
            {t.gallery} <span>{gallery.galleryTotal}</span>
          </button>
        </div>
      </div>
      {draft.candidate && (
        <div className="feedback">
          <p>{actions.unfinished}</p>
          <div className="action-row">
            <button
              type="button"
              className="primary"
              disabled={busy || exporting}
              onClick={() => {
                if (draft.candidate) applyWorkspace(draft.candidate);
              }}
            >
              {actions.resumeDraft}
            </button>
            <button type="button" onClick={() => void draft.discard()}>
              {actions.discardDraft}
            </button>
          </div>
        </div>
      )}
      {draft.status === "error" && !gallery.error && (
        <div className="feedback error" role="alert">
          <p>
            Draft recovery is unavailable. Download your work before leaving
            this page.
          </p>
          <button type="button" onClick={draft.retryStorage}>
            {copy.storageRetry}
          </button>
        </div>
      )}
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
        <div className="capture-workspace">
          <aside className="layout-panel" aria-labelledby="layout-heading">
            <h2 id="layout-heading">{t.chooseLayout.replace(":", "")}</h2>
            <TemplateSelector
              templates={templates}
              selectedTemplate={template.id}
              onSelectTemplate={askReset}
              disabled={busy}
              customTemplates={customTemplates}
              onSaveCustomTemplate={
                gallery.loaded && !gallery.error
                  ? async (newTemplate) => {
                      await saveCustomTemplate(newTemplate);
                      setCustomTemplates((templates) => [
                        ...templates,
                        newTemplate,
                      ]);
                    }
                  : undefined
              }
            />
            <p className="quiet-note">{copy.captureHelp}</p>
          </aside>
          <section
            className="capture-panel"
            ref={capturePanel}
            aria-label={t.camera}
            onDragOver={(event) => {
              if (event.dataTransfer.types.includes("Files"))
                event.preventDefault();
            }}
            onDrop={(event) => {
              if (!event.dataTransfer.files.length) return;
              event.preventDefault();
              void importPhotos(
                Array.from(event.dataTransfer.files),
                session.retakeIndex,
              );
            }}
          >
            <input
              hidden
              type="file"
              ref={importInput}
              accept={SUPPORTED_IMPORT_MIMES.join(",")}
              onChange={(event) => {
                const files = Array.from(event.currentTarget.files ?? []);
                event.currentTarget.value = "";
                void importPhotos(files, replacementIndex.current);
              }}
            />
            <div className="stage-toolbar">
              <span>
                {status}
                {camera.negotiatedResolution && (
                  <>
                    {" "}
                    · {camera.negotiatedResolution.width} ×{" "}
                    {camera.negotiatedResolution.height}
                    {camera.negotiatedResolution.frameRate &&
                      ` · ${camera.negotiatedResolution.frameRate} fps`}
                  </>
                )}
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
            <div className={`camera-stage ${flash ? "shutter-flash" : ""}`}>
              <video
                ref={videoRef}
                autoPlay
                muted
                playsInline
                style={{
                  transform: mirror ? "scaleX(-1)" : undefined,
                  filter: liveFilter,
                  visibility:
                    camera.status === "ready" && mode === "camera"
                      ? "visible"
                      : "hidden",
                }}
              />
              {mode === "sample" && (
                <>
                  <img
                    className="sample-stage-image"
                    src={
                      samplePhotos[
                        (session.retakeIndex ?? session.photos.length) %
                          samplePhotos.length
                      ]
                    }
                    alt={copy.sampleLabel}
                    style={{ filter: liveFilter }}
                  />
                  <span className="sample-label">{copy.sampleLabel}</span>
                </>
              )}
              {mode === "camera" && camera.status !== "ready" && (
                <div className="camera-empty">
                  {complete && (
                    <img
                      className="captured-backdrop"
                      src={session.photos[session.photos.length - 1]}
                      alt={copy.previewTitle}
                    />
                  )}
                  <div className="camera-empty-content">
                    <img
                      className="camera-mark"
                      src="/logo.svg"
                      width="54"
                      height="54"
                      alt=""
                    />
                    <h2>
                      {camera.status === "requesting"
                        ? copy.requesting
                        : complete
                          ? t.photoComplete
                          : copy.cameraOff}
                    </h2>
                    <p role={camera.error ? "alert" : undefined}>
                      {camera.error
                        ? copy.errors[camera.error]
                        : complete
                          ? copy.captureHelp
                          : copy.cameraOffNote}
                    </p>
                    {camera.status === "requesting" ? (
                      <button type="button" onClick={camera.stopCamera}>
                        {copy.cancel}
                      </button>
                    ) : (
                      !complete && (
                        <button
                          type="button"
                          className="primary"
                          onClick={() => {
                            setMessage(null);
                            void camera.startCamera({ frameRate });
                          }}
                        >
                          {camera.error ? copy.retry : copy.enable}
                        </button>
                      )
                    )}
                    {!complete && camera.status !== "requesting" && (
                      <button
                        type="button"
                        className="stage-secondary"
                        onClick={useSamples}
                      >
                        {copy.sample}
                      </button>
                    )}
                  </div>
                </div>
              )}
              {remaining !== null && (
                <span className="countdown" role="status" aria-live="assertive">
                  {remaining}
                </span>
              )}
              {showGrid && (camera.status === "ready" || mode === "sample") && (
                <div className="camera-grid" aria-hidden="true" />
              )}
            </div>
            <div className="capture-actions">
              {busy ? (
                <button
                  type="button"
                  className="primary"
                  onClick={cancelCapture}
                >
                  {copy.cancel}
                </button>
              ) : complete ? (
                <button type="button" className="primary" onClick={edit}>
                  {copy.review}
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    className="primary shutter-button"
                    ref={shutterButton}
                    disabled={mode !== "sample" && camera.status !== "ready"}
                    onClick={() => void capture(false)}
                  >
                    <span className="shutter-dot" aria-hidden="true" />
                    {session.retakeIndex !== null ? t.retake : t.takePhoto}
                  </button>
                  {template.photoCount > 1 && session.retakeIndex === null && (
                    <button
                      type="button"
                      disabled={mode !== "sample" && camera.status !== "ready"}
                      onClick={() => void capture(true)}
                    >
                      {autoInterval === 5
                        ? copy.auto
                        : `Auto strip (${autoInterval}s between photos)`}
                    </button>
                  )}
                </>
              )}
              {!complete && !busy && (
                <button type="button" onClick={() => openPhotoPicker()}>
                  {session.retakeIndex === null
                    ? actions.importPhotos
                    : actions.importReplacement}
                </button>
              )}
              {(session.photos.length > 0 || mode === "sample") && (
                <button
                  type="button"
                  onClick={() => askReset()}
                  disabled={busy}
                >
                  {copy.reset}
                </button>
              )}
            </div>
            <div className="photo-tray" aria-label={copy.previewTitle}>
              {Array.from({ length: template.photoCount }, (_, i) => (
                <div
                  key={i}
                  className={`photo-slot ${session.retakeIndex === i ? "retaking" : ""}`}
                >
                  {session.photos[i] ? (
                    <>
                      <img
                        src={session.photos[i]}
                        alt={`${copy.progress} ${i + 1}`}
                        style={{ filter: liveFilter }}
                      />
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => retake(i)}
                        aria-label={`${t.retake} ${i + 1}`}
                      >
                        {t.retake} {i + 1}
                      </button>
                      <div className="slot-actions">
                        <button
                          disabled={busy}
                          type="button"
                          aria-label={`${actions.replacePhoto} ${i + 1}`}
                          onClick={() => openPhotoPicker(i)}
                        >
                          {actions.replace}
                        </button>
                        {i > 0 && (
                          <button
                            disabled={busy}
                            type="button"
                            aria-label={`${actions.movePhoto} ${i + 1} ${actions.earlier}`}
                            onClick={() =>
                              dispatch({
                                type: "reorder",
                                fromIndex: i,
                                toIndex: i - 1,
                              })
                            }
                          >
                            ←
                          </button>
                        )}
                        {i < session.photos.length - 1 && (
                          <button
                            disabled={busy}
                            type="button"
                            aria-label={`${actions.movePhoto} ${i + 1} ${actions.later}`}
                            onClick={() =>
                              dispatch({
                                type: "reorder",
                                fromIndex: i,
                                toIndex: i + 1,
                              })
                            }
                          >
                            →
                          </button>
                        )}
                      </div>
                    </>
                  ) : (
                    <span>{String(i + 1).padStart(2, "0")}</span>
                  )}
                </div>
              ))}
            </div>
            {!complete && (
              <div className="capture-options">
                <label>
                  {copy.timer}
                  <select
                    aria-label={copy.timer}
                    value={timer}
                    onChange={(event) => setTimer(Number(event.target.value))}
                    disabled={busy}
                  >
                    <option value={0}>{copy.noDelay}</option>
                    <option value={3}>3 s</option>
                    <option value={5}>5 s</option>
                    <option value={10}>10 s</option>
                  </select>
                </label>
                {mode === "camera" && (
                  <label className="checkbox-label">
                    <input
                      type="checkbox"
                      checked={mirror}
                      onChange={(event) => setMirror(event.target.checked)}
                      disabled={busy}
                    />
                    {copy.mirror}
                  </label>
                )}
              </div>
            )}
            {mode === "camera" && camera.status === "ready" && (
              <div className="capture-options">
                {camera.devices.length > 1 && (
                  <label>
                    {actions.cameraDevice}
                    <select
                      disabled={busy}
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
                    disabled={busy}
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
                    disabled={busy}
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
                {camera.devices.length > 1 && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void camera.switchFacingMode(frameRate)}
                  >
                    {actions.switchCamera}
                  </button>
                )}
              </div>
            )}
            {mode === "camera" && camera.status === "ready" && (
              <CameraHardware
                capabilities={camera.capabilities}
                disabled={busy}
                apply={camera.applyTrackControl}
              />
            )}
            {motionProgress && (
              <p className="quiet-note" role="status">
                {motionProgress}
              </p>
            )}
            {motion && (
              <section className="motion-preview" aria-label="Recorded clip">
                {motion.format === "gif" ? (
                  <img src={motion.src} alt="Recorded camera GIF" />
                ) : (
                  <video
                    src={motion.src}
                    controls
                    playsInline
                    aria-label="Recorded clip"
                  />
                )}
                <div className="action-row">
                  <a
                    className="text-button"
                    href={motion.src}
                    download={`photobooth-motion.${motion.format}`}
                  >
                    {t.download} {motion.format.toUpperCase()}
                  </a>
                  <button
                    type="button"
                    disabled={!gallery.loaded || savingMotion}
                    onClick={() => void saveMotion()}
                  >
                    {t.saveToGallery}
                  </button>
                  <button type="button" onClick={() => setMotion(null)}>
                    {copy.close}
                  </button>
                </div>
              </section>
            )}
            {!complete && (
              <details className="capture-settings">
                <summary>{actions.captureSettings}</summary>
                <div className="capture-options">
                  <label>
                    {actions.previewFilter}
                    <select
                      disabled={busy || session.photos.length > 0}
                      value={capturePreset.id}
                      onChange={(event) =>
                        setLivePreset(event.target.value as FilterPresetId)
                      }
                    >
                      {FILTER_PRESETS.map((preset) => (
                        <option key={preset.id} value={preset.id}>
                          {preset.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  {template.photoCount > 1 && (
                    <label>
                      Seconds between photos
                      <input
                        type="number"
                        min={1}
                        max={30}
                        value={autoInterval}
                        disabled={busy}
                        onChange={(event) => {
                          const next = event.currentTarget.valueAsNumber;
                          if (Number.isFinite(next))
                            setAutoInterval(
                              Math.min(30, Math.max(1, Math.round(next))),
                            );
                        }}
                      />
                    </label>
                  )}
                  <label className="checkbox-label">
                    <input
                      type="checkbox"
                      checked={showGrid}
                      onChange={(event) => setShowGrid(event.target.checked)}
                    />{" "}
                    {actions.grid}
                  </label>
                  <label className="checkbox-label">
                    <input
                      type="checkbox"
                      disabled={busy}
                      checked={captureSound}
                      onChange={(event) =>
                        setCaptureSound(event.target.checked)
                      }
                    />{" "}
                    {actions.sounds}
                  </label>
                  <label className="checkbox-label">
                    <input
                      type="checkbox"
                      disabled={busy}
                      checked={flashEnabled}
                      onChange={(event) =>
                        setFlashEnabled(event.target.checked)
                      }
                    />{" "}
                    {actions.flash}
                  </label>
                  {exportCapabilities.fullscreen && (
                    <button
                      type="button"
                      onClick={() => {
                        const request = document.fullscreenElement
                          ? document.exitFullscreen()
                          : capturePanel.current?.requestFullscreen();
                        void request?.catch(() => setMessage("capture"));
                      }}
                    >
                      Toggle fullscreen
                    </button>
                  )}
                  {camera.status === "ready" && mode === "camera" && (
                    <>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void captureMotion("gif")}
                      >
                        Capture 2-second GIF
                      </button>
                      {videoSupported && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void captureMotion("video")}
                        >
                          Record 3-second clip
                        </button>
                      )}
                    </>
                  )}
                </div>
              </details>
            )}
          </section>
          <aside className="strip-panel" aria-labelledby="strip-heading">
            <h2 id="strip-heading">{copy.previewTitle}</h2>
            <p>
              {session.photos.length
                ? `${session.photos.length} / ${template.photoCount} ${t.photos}`
                : copy.previewNote}
            </p>
            <StripPreview
              template={template}
              studioTemplate={studioTemplate}
              footerText={studioTemplate.defaultTheme.captionText}
              photos={
                session.photos.length
                  ? session.photos
                  : Array.from(
                      { length: template.photoCount },
                      (_, index) => samplePhotos[index % samplePhotos.length],
                    )
              }
              caption={
                session.photos.length ? copy.previewTitle : copy.sampleLabel
              }
            />
            <p className="quiet-note">
              {template.size}
              <br />
              {copy.local}
            </p>
            {mode !== "sample" &&
              camera.status !== "requesting" &&
              !session.photos.length && (
                <button
                  type="button"
                  className="text-button"
                  onClick={useSamples}
                >
                  {copy.sample}
                </button>
              )}
          </aside>
        </div>
      )}
      {phase === "edit" && composition && (
        <>
          <div className="edit-topline">
            <p>{mode === "sample" ? copy.sampleLabel : copy.local}</p>
            <div className="action-row">
              <button
                type="button"
                onClick={() => {
                  setPhase("capture");
                  setMessage(null);
                }}
              >
                {t.retake}
              </button>
              <button
                type="button"
                disabled={exporting}
                onClick={() => askReset()}
              >
                {copy.reset}
              </button>
            </div>
          </div>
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
            customTemplates={customTemplates}
          />
          <div className="export-bar">
            <label>
              {copy.format}
              <select
                aria-label={copy.format}
                value={format}
                onChange={(event) =>
                  setFormat(event.target.value as ExportFormat)
                }
                disabled={exporting}
              >
                <option value="png">PNG</option>
                <option value="jpeg">JPEG</option>
                {exportCapabilities.webp && <option value="webp">WebP</option>}
              </select>
            </label>
            <label>
              {actions.exportSize}
              <select
                value={scale}
                disabled={exporting}
                onChange={(event) => setScale(Number(event.target.value))}
              >
                <option value={1}>{actions.actualSize}</option>
                <option value={2}>{actions.highResolution}</option>
              </select>
            </label>
            <button
              type="button"
              disabled={exporting || !gallery.loaded || gallery.error}
              onClick={() => void exportPhoto("gallery")}
            >
              {exporting ? t.processing : t.saveToGallery}
            </button>
            <button
              type="button"
              className="primary"
              disabled={exporting}
              onClick={() => void exportPhoto("download")}
            >
              {exporting ? t.processing : t.downloadStrip}
            </button>
          </div>
          <StudioExport
            disabled={exporting}
            photoCount={session.photos.length}
            shareAvailable={exportCapabilities.share}
            preparedShare={Boolean(preparedShare)}
            onExport={exportExtra}
            onShare={() => void sharePreparedFile()}
          />
          {exporting && (
            <button type="button" onClick={() => exportWork.current?.abort()}>
              Cancel export
            </button>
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
        <section className="gallery-panel" aria-label={t.gallery}>
          <input
            type="file"
            hidden
            ref={archiveInput}
            accept=".zip,application/zip"
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = "";
              if (!file) return;
              if (session.photos.length) {
                setDialog({
                  message:
                    "Import this project and replace the current session?",
                  action: () => void openArchive(file),
                });
              } else void openArchive(file);
            }}
          />
          <button
            className="text-button"
            type="button"
            disabled={projectBusy}
            onClick={() => archiveInput.current?.click()}
          >
            {actions.importBackup}
          </button>
          {gallery.galleryTotal > 0 && (
            <form
              className="action-row gallery-toolbar"
              role="search"
              onSubmit={(event) => {
                event.preventDefault();
                setGallerySearchApplied(gallerySearch.trim());
                void gallery.filterGallery({
                  search: gallerySearch.trim(),
                  favoritesOnly,
                });
              }}
            >
              <label>
                Search saved photos
                <input
                  type="search"
                  value={gallerySearch}
                  onChange={(event) => setGallerySearch(event.target.value)}
                />
              </label>
              <button type="submit">Search</button>
              <button
                type="button"
                aria-pressed={favoritesOnly}
                onClick={() => {
                  setFavoritesOnly(!favoritesOnly);
                  void gallery.filterGallery({
                    search: gallerySearchApplied,
                    favoritesOnly: !favoritesOnly,
                  });
                }}
              >
                Favorites
              </button>
            </form>
          )}
          {gallery.projects.length > 0 && (
            <section
              aria-labelledby="project-heading"
              className="gallery-projects"
            >
              <h2 id="project-heading">{actions.projects}</h2>
              <ul>
                {gallery.projects.map((project) => (
                  <li key={project.id}>
                    <strong>{project.name}</strong>
                    <div className="action-row">
                      <button
                        type="button"
                        disabled={projectBusy || exporting}
                        onClick={() => {
                          if (session.photos.length) {
                            setDialog({
                              message:
                                "Open this project and replace the current session?",
                              action: () => void openProject(project),
                            });
                          } else void openProject(project);
                        }}
                      >
                        {actions.openProject}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setDialog({
                            message: "Delete this saved project?",
                            action: () =>
                              void gallery.removeProject(project.id),
                          })
                        }
                      >
                        {t.delete}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {(gallery.migrationReport?.status === "partial" ||
            gallery.migrationReport?.status === "failed") && (
            <div className="feedback error" role="alert">
              <p>
                Some legacy photos could not be moved. The original gallery data
                is still in this browser.
              </p>
              {gallery.migrationReport.errors.slice(0, 3).map((error) => (
                <p key={error}>{error}</p>
              ))}
              <div className="action-row">
                <button
                  type="button"
                  onClick={() => void downloadLegacyGallery()}
                >
                  Download legacy gallery data
                </button>
                <button type="button" onClick={() => void gallery.load()}>
                  {copy.storageRetry}
                </button>
              </div>
            </div>
          )}
          {gallery.error && gallery.galleryPhotos.length > 0 && (
            <div className="feedback error" role="alert">
              <p>{copy.galleryError}</p>
              <button onClick={gallery.load}>{copy.storageRetry}</button>
            </div>
          )}
          {!gallery.loaded ? (
            <p role="status">{t.processing}</p>
          ) : gallery.error && gallery.galleryPhotos.length === 0 ? (
            <div className="empty-gallery">
              <p role="alert">{copy.galleryError}</p>
              <button onClick={gallery.load}>{copy.storageRetry}</button>
            </div>
          ) : gallery.galleryPhotos.length === 0 ? (
            <div className="empty-gallery">
              {gallery.galleryTotal ? (
                <h2>No saved photos match this filter.</h2>
              ) : (
                <>
                  <h2>{t.galleryEmpty}</h2>
                  <p>{copy.emptyHelp}</p>
                  <button
                    className="primary"
                    onClick={() => setPhase(composition ? "edit" : "capture")}
                  >
                    {copy.studio}
                  </button>
                </>
              )}
            </div>
          ) : (
            <div className="gallery-grid">
              {gallery.galleryPhotos.map((photo) => (
                <article key={photo.id}>
                  <button
                    type="button"
                    className="gallery-image"
                    onClick={() => setViewPhoto(photo)}
                    aria-label={t.view}
                  >
                    {photo.kind === "video" ? (
                      <video
                        src={photo.src}
                        muted
                        playsInline
                        preload="metadata"
                        aria-label={photo.title}
                      />
                    ) : (
                      <img
                        src={photo.thumbnailSrc}
                        alt={copy.previewTitle}
                        loading="lazy"
                      />
                    )}
                  </button>
                  <p>
                    {new Intl.DateTimeFormat(language, {
                      dateStyle: "medium",
                      timeStyle: "short",
                    }).format(photo.timestamp)}
                    {photo.metadata?.sample && (
                      <span> · {copy.sampleLabel}</span>
                    )}
                  </p>
                  <div className="action-row">
                    <button
                      type="button"
                      aria-pressed={photo.favorite}
                      onClick={() => void gallery.toggleFavorite(photo.id)}
                    >
                      Favorite
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void import("@/lib/composition").then(
                          ({ downloadImage }) =>
                            downloadImage(
                              photo.src,
                              `${photo.id}.${photo.format === "jpeg" ? "jpg" : photo.format}`,
                            ),
                        )
                      }
                    >
                      {t.download}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setDialog({
                          message: copy.deleteConfirm,
                          action: () => gallery.deleteFromGallery(photo.id),
                        })
                      }
                    >
                      {t.delete}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
          {gallery.matchingTotal > gallery.galleryPhotos.length && (
            <button type="button" onClick={() => void gallery.loadMore()}>
              Load more photos
            </button>
          )}
          {gallery.quotaInfo && (
            <details className="gallery-storage">
              <summary>Browser storage</summary>
              <p>
                {(gallery.quotaInfo.usageBytes / 1024 ** 2).toLocaleString(
                  language,
                  { maximumFractionDigits: 1 },
                )}{" "}
                MB used for this site.
              </p>
              <button
                type="button"
                onClick={() => {
                  void gallery
                    .runStorageCleanup()
                    .then((count) =>
                      setStorageFeedback(
                        count === 0
                          ? "No unused files found."
                          : `Removed ${count} unused file${count === 1 ? "" : "s"}.`,
                      ),
                    )
                    .catch(() =>
                      setStorageFeedback("Could not clean up browser storage."),
                    );
                }}
              >
                Clean up unused files
              </button>
              <p className="quiet-note" aria-live="polite">
                {storageFeedback}
              </p>
            </details>
          )}
        </section>
      )}
      {dialog && (
        <ConfirmDialog
          message={dialog.message}
          onConfirm={dialog.action}
          onClose={() => setDialog(null)}
        />
      )}
      {viewPhoto && (
        <PhotoDialog photo={viewPhoto} onClose={() => setViewPhoto(null)} />
      )}
    </div>
  );
}
function PhotoDialog({
  photo,
  onClose,
}: {
  photo: GalleryPhoto;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const { copy } = useLanguage();
  useEffect(() => {
    ref.current?.showModal();
    const dialog = ref.current;
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="photo-dialog"
      aria-label={copy.previewTitle}
      onCancel={onClose}
      onClose={onClose}
    >
      <button type="button" onClick={onClose} autoFocus>
        {copy.close}
      </button>
      {photo.kind === "video" ? (
        <video src={photo.src} controls playsInline aria-label={photo.title} />
      ) : (
        <img src={photo.src} alt={copy.previewTitle} />
      )}
    </dialog>
  );
}
