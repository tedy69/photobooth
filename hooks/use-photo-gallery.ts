"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  getDatabase,
  isIndexedDBAvailable,
  isQuotaExceededError,
  unpackAsset,
  unpackThumbnail,
} from "@/storage/database";
import {
  dataUrlToBlob,
  migrateLegacyLocalStorageGallery,
  type MigrationReport,
} from "@/storage/migration";
import {
  assignGalleryItemToCollection,
  cleanupOrphanedAssets,
  createCollection,
  deleteGalleryItems,
  deleteProject,
  getStorageQuotaInfo,
  listCollections,
  listGalleryItems,
  listProjects,
  saveGalleryExport,
  toggleGalleryFavorite,
  type StorageQuotaInfo,
} from "@/storage/repositories";
import type { StoredCollection, StoredProject } from "@/storage/database";

export interface GalleryPhoto {
  id: string;
  assetId: string;
  src: string;
  thumbnailSrc: string;
  kind: "strip" | "photo" | "gif" | "video";
  format: "png" | "jpeg" | "webp" | "gif" | "webm" | "mp4";
  title: string;
  templateId?: string;
  projectId?: string;
  favorite: boolean;
  collectionIds: string[];
  timestamp: number;
  width?: number;
  height?: number;
  metadata?: {
    hasStickers?: boolean;
    stickerCount?: number;
    sample?: boolean;
    legacyMigrated?: boolean;
  };
}

const GALLERY_PAGE_SIZE = 24;
type GalleryFilters = {
  search?: string;
  favoritesOnly?: boolean;
  collectionId?: string;
};

export function parseGallery(value: string | null): Array<{
  id: string;
  src: string;
  timestamp: number;
  metadata?: { hasStickers?: boolean; stickerCount?: number; sample?: boolean };
}> {
  if (!value) return [];
  const parsed: unknown = JSON.parse(value);
  if (
    !Array.isArray(parsed) ||
    !parsed.every(
      (photo) =>
        photo &&
        typeof photo.id === "string" &&
        typeof photo.src === "string" &&
        /^data:image\/(png|jpeg|webp);base64,/.test(photo.src) &&
        typeof photo.timestamp === "number" &&
        Number.isFinite(photo.timestamp) &&
        Math.abs(photo.timestamp) <= 8.64e15,
    )
  ) {
    throw new Error("Invalid gallery");
  }
  return parsed;
}

export function usePhotoGallery() {
  const [galleryPhotos, setPhotos] = useState<GalleryPhoto[]>([]);
  const [galleryTotal, setGalleryTotal] = useState(0);
  const [matchingTotal, setMatchingTotal] = useState(0);
  const [projects, setProjects] = useState<StoredProject[]>([]);
  const [collections, setCollections] = useState<StoredCollection[]>([]);
  const [quotaInfo, setQuotaInfo] = useState<StorageQuotaInfo | null>(null);
  const [migrationReport, setMigrationReport] =
    useState<MigrationReport | null>(null);
  const [error, setError] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const urlsRef = useRef<string[]>([]);
  const loadVersion = useRef(0);
  const filters = useRef<GalleryFilters>({});
  const pageSize = useRef(GALLERY_PAGE_SIZE);
  const invalidateLoad = useCallback(() => {
    loadVersion.current += 1;
  }, []);

  const revokeUrls = useCallback(() => {
    for (const url of urlsRef.current) {
      URL.revokeObjectURL(url);
    }
    urlsRef.current = [];
  }, []);

  const load = useCallback(async () => {
    const version = ++loadVersion.current;
    if (!isIndexedDBAvailable()) {
      setError(true);
      setErrorMessage("IndexedDB is unavailable in this browser.");
      setLoaded(true);
      return;
    }
    try {
      const report = await migrateLegacyLocalStorageGallery();
      const db = getDatabase();
      const [{ items, total }, storedProjects, storedCollections, quota] =
        await Promise.all([
          listGalleryItems({ ...filters.current, limit: pageSize.current }),
          listProjects(),
          listCollections(),
          getStorageQuotaInfo(),
        ]);
      const assets = await db.assets.bulkGet(items.map((item) => item.assetId));
      if (version !== loadVersion.current) return;
      if (report.status !== "skipped") setMigrationReport(report);

      const nextUrls: string[] = [];
      const mapped: GalleryPhoto[] = [];
      for (const [index, item] of items.entries()) {
        const row = assets[index];
        if (!row) continue;
        const asset = unpackAsset(row);
        const thumbnail = unpackThumbnail(item);
        const fullUrl = URL.createObjectURL(asset.blob);
        const thumbUrl = thumbnail ? URL.createObjectURL(thumbnail) : fullUrl;
        nextUrls.push(fullUrl);
        if (thumbUrl !== fullUrl) nextUrls.push(thumbUrl);

        mapped.push({
          id: item.id,
          assetId: item.assetId,
          src: fullUrl,
          thumbnailSrc: thumbUrl,
          kind: item.kind,
          format: item.format,
          title: item.title,
          templateId: item.templateId,
          projectId: item.projectId,
          favorite: item.favorite,
          collectionIds: item.collectionIds,
          timestamp: item.timestamp,
          width: item.width,
          height: item.height,
          metadata: item.metadata,
        });
      }

      revokeUrls();
      urlsRef.current = nextUrls;
      setPhotos(mapped);
      setGalleryTotal(quota.galleryCount);
      setMatchingTotal(total);
      setProjects(storedProjects);
      setCollections(storedCollections);
      setQuotaInfo(quota);
      setError(false);
      setErrorMessage(null);
    } catch (err) {
      if (version !== loadVersion.current) return;
      setError(true);
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to load gallery storage",
      );
    } finally {
      if (version === loadVersion.current) setLoaded(true);
    }
  }, [revokeUrls]);
  const filterGallery = useCallback(
    async (next: GalleryFilters) => {
      filters.current = next;
      pageSize.current = GALLERY_PAGE_SIZE;
      await load();
    },
    [load],
  );
  const loadMore = useCallback(async () => {
    pageSize.current += GALLERY_PAGE_SIZE;
    await load();
  }, [load]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => {
      clearTimeout(timer);
      invalidateLoad();
      revokeUrls();
    };
  }, [load, revokeUrls, invalidateLoad]);

  const saveBlobToGallery = useCallback(
    async (params: {
      blob: Blob;
      kind?: GalleryPhoto["kind"];
      format?: GalleryPhoto["format"];
      title?: string;
      templateId?: string;
      projectId?: string;
      width?: number;
      height?: number;
      metadata?: GalleryPhoto["metadata"];
    }): Promise<boolean> => {
      if (!loaded) return false;
      try {
        await saveGalleryExport({
          blob: params.blob,
          kind: params.kind ?? "strip",
          format: params.format ?? "png",
          title: params.title ?? "Photo Strip",
          templateId: params.templateId,
          projectId: params.projectId,
          width: params.width,
          height: params.height,
          metadata: params.metadata,
        });
        await load();
        return true;
      } catch (err) {
        setError(true);
        setErrorMessage(
          isQuotaExceededError(err)
            ? "Browser storage quota exceeded."
            : err instanceof Error
              ? err.message
              : "Failed to save to browser storage.",
        );
        return false;
      }
    },
    [loaded, load],
  );

  const saveToGallery = useCallback(
    async (
      src: string | Blob,
      metadata?: GalleryPhoto["metadata"] & {
        kind?: GalleryPhoto["kind"];
        format?: GalleryPhoto["format"];
        title?: string;
        templateId?: string;
        projectId?: string;
        width?: number;
        height?: number;
      },
    ): Promise<boolean> => {
      try {
        const blob = typeof src === "string" ? dataUrlToBlob(src) : src;
        return await saveBlobToGallery({
          blob,
          kind: metadata?.kind ?? "strip",
          format: metadata?.format ?? "png",
          title: metadata?.title ?? "Photo Strip",
          templateId: metadata?.templateId,
          projectId: metadata?.projectId,
          width: metadata?.width,
          height: metadata?.height,
          metadata,
        });
      } catch (err) {
        setError(true);
        setErrorMessage(
          err instanceof Error ? err.message : "Failed to save to gallery.",
        );
        return false;
      }
    },
    [saveBlobToGallery],
  );

  const deleteFromGallery = useCallback(
    async (id: string) => {
      try {
        await deleteGalleryItems([id]);
        await load();
        return true;
      } catch {
        setError(true);
        return false;
      }
    },
    [load],
  );

  const deleteManyFromGallery = useCallback(
    async (ids: string[]) => {
      try {
        await deleteGalleryItems(ids);
        await load();
        return true;
      } catch {
        setError(true);
        return false;
      }
    },
    [load],
  );

  const toggleFavorite = useCallback(
    async (id: string) => {
      try {
        await toggleGalleryFavorite(id);
        await load();
      } catch {
        setError(true);
      }
    },
    [load],
  );

  const addCollection = useCallback(
    async (name: string) => {
      const col = await createCollection(name);
      await load();
      return col;
    },
    [load],
  );

  const toggleCollectionItem = useCallback(
    async (itemId: string, collectionId: string) => {
      await assignGalleryItemToCollection(itemId, collectionId);
      await load();
    },
    [load],
  );

  const removeProject = useCallback(
    async (projectId: string) => {
      await deleteProject(projectId);
      await load();
    },
    [load],
  );

  const clearGallery = useCallback(async () => {
    try {
      const db = getDatabase();
      await db.transaction("rw", db.gallery, db.assets, async () => {
        await db.gallery.clear();
      });
      await cleanupOrphanedAssets();
      await load();
      return true;
    } catch {
      setError(true);
      return false;
    }
  }, [load]);

  const runStorageCleanup = useCallback(async () => {
    const removed = await cleanupOrphanedAssets();
    await load();
    return removed;
  }, [load]);

  const getAssetBlob = useCallback(
    async (assetId: string): Promise<Blob | null> => {
      try {
        const asset = await getDatabase().assets.get(assetId);
        return asset ? unpackAsset(asset).blob : null;
      } catch {
        return null;
      }
    },
    [],
  );

  return {
    galleryPhotos,
    galleryTotal,
    matchingTotal,
    filterGallery,
    loadMore,
    projects,
    collections,
    quotaInfo,
    migrationReport,
    loaded,
    error,
    errorMessage,
    saveToGallery,
    saveBlobToGallery,
    deleteFromGallery,
    deleteManyFromGallery,
    toggleFavorite,
    addCollection,
    toggleCollectionItem,
    removeProject,
    clearGallery,
    runStorageCleanup,
    getAssetBlob,
    load,
  };
}
