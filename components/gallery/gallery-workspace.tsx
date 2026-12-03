"use client";

import { useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Ellipsis,
  FileImage,
  FolderOpen,
  Images,
  Search,
  Star,
  Upload,
  ZoomIn,
} from "lucide-react";
import { useLanguage } from "@/hooks/use-language";
import type { GalleryPhoto, usePhotoGallery } from "@/hooks/use-photo-gallery";
import { getStudioActions } from "@/lib/studio-copy";
import { galleryCopy } from "@/lib/translations/gallery";
import { message } from "@/lib/translations/locale";
import { publicCopy } from "@/lib/translations/public";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { unpackThumbnail, type StoredProject } from "@/storage/database";

type GalleryData = ReturnType<typeof usePhotoGallery>;
type GalleryTab = "all" | "projects" | "photos" | "favorites" | "motion";

function downloadPhoto(photo: GalleryPhoto) {
  void import("@/lib/composition").then(({ downloadImage }) =>
    downloadImage(
      photo.src,
      `${photo.id}.${photo.format === "jpeg" ? "jpg" : photo.format}`,
    ),
  );
}

function ProjectThumbnail({ project }: { project: StoredProject }) {
  const image = useRef<HTMLImageElement>(null);
  const hasThumbnail = Boolean(project.thumbnailBlob || project.thumbnailBytes);
  useEffect(() => {
    const element = image.current;
    if (!element) return;
    const blob = unpackThumbnail(project);
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    element.src = url;
    return () => URL.revokeObjectURL(url);
  }, [project]);
  return hasThumbnail ? (
    <img ref={image} alt="" decoding="async" />
  ) : (
    <FolderOpen aria-hidden="true" />
  );
}

function PhotoViewer({
  photo,
  onClose,
  step,
  canNext,
  canPrevious,
}: {
  photo: GalleryPhoto;
  onClose: () => void;
  step: (direction: number) => void;
  canNext: boolean;
  canPrevious: boolean;
}) {
  const { t, language, copy } = useLanguage();
  const labels = galleryCopy[language];
  const [zoom, setZoom] = useState(false);
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        closeLabel={copy.close}
        className="gallery-viewer sm:max-w-[min(94vw,1120px)]"
        onKeyDown={(event) => {
          if (event.key === "ArrowLeft" && canPrevious) step(-1);
          if (event.key === "ArrowRight" && canNext) step(1);
        }}
      >
        <DialogTitle>{photo.title}</DialogTitle>
        <DialogDescription className="sr-only">
          {labels.viewer}
        </DialogDescription>
        <div className="viewer-art" data-zoom={zoom}>
          {photo.kind === "video" ? (
            <video
              src={photo.src}
              controls
              playsInline
              aria-label={photo.title}
            />
          ) : (
            <img src={photo.src} alt={photo.title} />
          )}
        </div>
        <div className="flex flex-wrap justify-between gap-2">
          <div className="flex gap-2">
            <Button
              size="icon"
              className="size-11"
              variant="outline"
              disabled={!canPrevious}
              aria-label={labels.previous}
              onClick={() => step(-1)}
            >
              <ChevronLeft />
            </Button>
            <Button
              size="icon"
              className="size-11"
              variant="outline"
              disabled={!canNext}
              aria-label={labels.next}
              onClick={() => step(1)}
            >
              <ChevronRight />
            </Button>
          </div>
          <div className="flex gap-2">
            {photo.kind !== "video" && (
              <Button
                variant="outline"
                size="icon"
                className="size-11"
                aria-label={labels.zoom}
                aria-pressed={zoom}
                onClick={() => setZoom(!zoom)}
              >
                <ZoomIn />
              </Button>
            )}
            <Button className="h-11" onClick={() => downloadPhoto(photo)}>
              <Download aria-hidden="true" />
              {t.download}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function GalleryWorkspace({
  gallery,
  projectBusy,
  onImport,
  onOpen,
  onConfirm,
  onReturn,
  onLegacyBackup,
}: {
  gallery: GalleryData;
  projectBusy: boolean;
  onImport: (file: File) => void;
  onOpen: (project: StoredProject) => void;
  onConfirm: (message: string, action: () => void) => void;
  onReturn: () => void;
  onLegacyBackup: () => void;
}) {
  const { t, copy, language } = useLanguage();
  const actions = getStudioActions(language);
  const labels = galleryCopy[language];
  const input = useRef<HTMLInputElement>(null);
  const [tab, setTab] = useState<GalleryTab>("all");
  const [query, setQuery] = useState("");
  const [term, setTerm] = useState("");
  const [viewer, setViewer] = useState<string | null>(null);
  const [storageFeedback, setStorageFeedback] = useState("");
  const date = new Intl.DateTimeFormat(language, { dateStyle: "medium" });
  const photos = gallery.galleryPhotos.filter((photo) =>
    tab === "motion"
      ? photo.kind === "gif" || photo.kind === "video"
      : tab === "photos"
        ? photo.kind !== "gif" && photo.kind !== "video"
        : tab !== "projects",
  );
  const projects =
    tab === "all" || tab === "projects"
      ? gallery.projects.filter((project) =>
          project.name.toLowerCase().includes(term.toLowerCase()),
        )
      : [];
  const selectedIndex = photos.findIndex((photo) => photo.id === viewer);
  const selected = photos[selectedIndex];
  const migration = gallery.migrationReport;
  const tabs: Array<[GalleryTab, string]> = [
    ["all", labels.all],
    ["projects", labels.projects],
    ["photos", labels.photos],
    ["favorites", labels.favorites],
    ["motion", labels.motion],
  ];
  return (
    <section className="gallery-panel library-workspace" aria-label={t.gallery}>
      <input
        type="file"
        hidden
        ref={input}
        accept=".zip,application/zip"
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = "";
          if (file) onImport(file);
        }}
      />
      <div className="library-tools">
        <div
          role="group"
          aria-label={labels.filter}
          className="flex flex-wrap gap-1"
        >
          {tabs.map(([value, label]) => (
            <Button
              key={value}
              variant={tab === value ? "secondary" : "ghost"}
              className="h-11"
              aria-pressed={tab === value}
              onClick={() => {
                setTab(value);
                void gallery.filterGallery({
                  search: term,
                  favoritesOnly: value === "favorites",
                });
              }}
            >
              {label}
            </Button>
          ))}
        </div>
        <Button
          variant="outline"
          className="h-11"
          disabled={projectBusy}
          onClick={() => input.current?.click()}
        >
          <Upload aria-hidden="true" />
          {actions.importBackup}
        </Button>
      </div>
      {(gallery.galleryTotal > 0 || gallery.projects.length > 0) && (
        <form
          className="library-search mb-6 flex gap-2"
          role="search"
          onSubmit={(event) => {
            event.preventDefault();
            setTerm(query.trim());
            void gallery.filterGallery({
              search: query.trim(),
              favoritesOnly: tab === "favorites",
            });
          }}
        >
          <Input
            className="h-11 max-w-sm"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={labels.searchField}
            aria-label={labels.searchField}
          />
          <Button type="submit" variant="outline" className="h-11">
            <Search aria-hidden="true" />
            {labels.search}
          </Button>
        </form>
      )}
      {(migration?.status === "partial" || migration?.status === "failed") && (
        <div className="feedback error" role="alert">
          <p>{labels.migration}</p>
          {migration.errors.slice(0, 3).map((error) => (
            <p key={error}>{error}</p>
          ))}
          <div className="flex flex-wrap gap-2">
            <Button onClick={onLegacyBackup} variant="outline">
              {labels.backup}
            </Button>
            <Button variant="outline" onClick={() => void gallery.load()}>
              {copy.storageRetry}
            </Button>
          </div>
        </div>
      )}
      {gallery.error && (
        <div className="feedback error" role="alert">
          <p>{copy.galleryError}</p>
          <Button variant="outline" onClick={() => void gallery.load()}>
            {copy.storageRetry}
          </Button>
        </div>
      )}
      {!gallery.loaded ? (
        <div className="grid grid-cols-2 gap-4" role="status">
          <span className="sr-only">{t.processing}</span>
          <div className="h-44 animate-pulse bg-muted" aria-hidden="true" />
          <div className="h-44 animate-pulse bg-muted" aria-hidden="true" />
        </div>
      ) : !photos.length && !projects.length && !gallery.error ? (
        <div className="empty-gallery">
          <span className="gallery-empty-icon" aria-hidden="true">
            <Images />
          </span>
          <h2>
            {gallery.galleryTotal || gallery.projects.length
              ? labels.emptyView
              : language === "en"
                ? "Room for good memories."
                : t.galleryEmpty}
          </h2>
          {!gallery.galleryTotal && (
            <>
              <p>{copy.emptyHelp}</p>
              <Button className="h-11" onClick={onReturn}>
                {publicCopy[language].start}
              </Button>
            </>
          )}
        </div>
      ) : (
        photos.length > 0 && (
          <section
            className="library-photos"
            aria-labelledby="library-photos-heading"
          >
            <h2 id="library-photos-heading">
              {labels.saved}
            </h2>
            <div className="gallery-grid">
              {photos.map((photo) => (
                <article key={photo.id}>
                  <button
                    type="button"
                    className="gallery-image"
                    style={{
                      aspectRatio:
                        photo.width && photo.height
                          ? photo.width / photo.height
                          : undefined,
                    }}
                    onClick={() => setViewer(photo.id)}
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
                    ) : photo.thumbnailSrc ? (
                      <img
                        src={photo.thumbnailSrc}
                        alt={copy.previewTitle}
                        loading="lazy"
                      />
                    ) : (
                      <FileImage aria-hidden="true" />
                    )}
                  </button>
                  <div className="library-card-meta">
                    <div>
                      <strong>{photo.title}</strong>
                      <p>
                        {date.format(photo.timestamp)}
                        {photo.metadata?.sample && ` · ${copy.sampleLabel}`}
                      </p>
                    </div>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-11"
                          aria-label={labels.photoActions}
                        >
                          <Ellipsis aria-hidden="true" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          onSelect={() => void gallery.toggleFavorite(photo.id)}
                        >
                          <Star aria-hidden="true" />
                          {photo.favorite ? labels.unfavorite : labels.favorite}
                        </DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => downloadPhoto(photo)}>
                          {t.download}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          variant="destructive"
                          onSelect={() =>
                            onConfirm(
                              copy.deleteConfirm,
                              () => void gallery.deleteFromGallery(photo.id),
                            )
                          }
                        >
                          {t.delete}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )
      )}
      {gallery.matchingTotal > gallery.galleryPhotos.length &&
        tab !== "projects" && (
          <Button
            variant="outline"
            className="mt-5 h-11"
            onClick={() => void gallery.loadMore()}
          >
            {labels.loadMore}
          </Button>
        )}
      {projects.length > 0 && (
        <section className="library-projects" aria-labelledby="project-heading">
          <h2 id="project-heading">{actions.projects}</h2>
          <ul>
            {projects.map((project) => (
              <li key={project.id}>
                <div className="project-art">
                  <ProjectThumbnail project={project} />
                </div>
                <strong>{project.name}</strong>
                <p>{date.format(project.updatedAt)}</p>
                <div className="flex items-center justify-between gap-2">
                  <Button
                    variant="outline"
                    className="h-11"
                    disabled={projectBusy}
                    onClick={() => onOpen(project)}
                  >
                    {actions.openProject}
                  </Button>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-11"
                        aria-label={message(labels.projectActions, { name: project.name })}
                      >
                        <Ellipsis aria-hidden="true" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem
                        variant="destructive"
                        onSelect={() =>
                          onConfirm(
                            labels.deleteProject,
                            () => void gallery.removeProject(project.id),
                          )
                        }
                      >
                        {t.delete}
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      {gallery.quotaInfo && (
        <details className="gallery-storage">
          <summary>{labels.storage}</summary>
          <p>
            {message(labels.usage, { amount: (gallery.quotaInfo.usageBytes / 1024 ** 2).toLocaleString(language, { maximumFractionDigits: 1 }) })}
          </p>
          <Button
            className="my-3"
            variant="outline"
            onClick={() => {
              void gallery
                .runStorageCleanup()
                .then((count) =>
                  setStorageFeedback(
                    count
                      ? message(labels.cleaned, { count: new Intl.NumberFormat(language).format(count) })
                      : labels.clean,
                  ),
                )
                .catch(() =>
                  setStorageFeedback(labels.cleanError),
                );
            }}
          >
            {labels.cleanup}
          </Button>
          <p aria-live="polite">{storageFeedback}</p>
        </details>
      )}
      {selected && (
        <PhotoViewer
          photo={selected}
          onClose={() => setViewer(null)}
          canNext={selectedIndex < photos.length - 1}
          canPrevious={selectedIndex > 0}
          step={(direction) => {
            const next = photos[selectedIndex + direction];
            if (next) setViewer(next.id);
          }}
        />
      )}
    </section>
  );
}
