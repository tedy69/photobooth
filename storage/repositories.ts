import {
  getDatabase,
  packAsset,
  packThumbnail,
  unpackAsset,
  type StoredAsset,
  type StoredCollection,
  type StoredCustomSticker,
  type StoredDraft,
  type StoredGalleryItem,
  type StoredProject,
} from "./database";
import { dataUrlToBlob } from "./migration";
import { parseCustomTemplate, parseEventProfile } from "@/lib/schemas";
import { segmentationSources } from "@/engine/segmentation/photo-sources";
import type {
  EventProfile,
  StudioDocument,
  StudioTemplate,
} from "@/types/studio";

export interface StorageQuotaInfo {
  usageBytes: number;
  quotaBytes: number;
  percentUsed: number;
  assetCount: number;
  galleryCount: number;
  projectCount: number;
}

export async function createThumbnailBlob(
  source: Blob | string,
  maxDimension = 360,
): Promise<Blob> {
  if (typeof document === "undefined") {
    return typeof source === "string" ? dataUrlToBlob(source) : source;
  }
  const blob = typeof source === "string" ? dataUrlToBlob(source) : source;
  const url = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error("Thumbnail decode failed"));
      element.src = url;
    });
    const scale = Math.min(
      1,
      maxDimension / Math.max(img.width || 1, img.height || 1),
    );
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return blob;
    ctx.drawImage(img, 0, 0, width, height);
    const thumb = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/webp", 0.82),
    );
    return thumb ?? blob;
  } catch {
    return blob;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function saveAsset(
  blob: Blob,
  kind: StoredAsset["kind"],
  dimensions?: { width?: number; height?: number },
  id = crypto.randomUUID(),
): Promise<StoredAsset> {
  const db = getDatabase();
  const asset: StoredAsset = {
    id,
    blob,
    mimeType: blob.type || "image/png",
    width: dimensions?.width,
    height: dimensions?.height,
    byteLength: blob.size,
    createdAt: Date.now(),
    kind,
  };
  await db.assets.put(await packAsset(asset));
  return asset;
}

export async function getAsset(id: string): Promise<StoredAsset | undefined> {
  const asset = await getDatabase().assets.get(id);
  return asset ? unpackAsset(asset) : undefined;
}

export async function saveGalleryExport(params: {
  blob: Blob;
  kind: StoredGalleryItem["kind"];
  format: StoredGalleryItem["format"];
  title: string;
  templateId?: string;
  projectId?: string;
  width?: number;
  height?: number;
  metadata?: StoredGalleryItem["metadata"];
}): Promise<StoredGalleryItem> {
  const db = getDatabase();
  const id = crypto.randomUUID();
  const assetId = `export-${id}`;
  const timestamp = Date.now();
  const thumbnailBlob =
    params.kind === "video" || params.kind === "gif"
      ? undefined
      : await createThumbnailBlob(params.blob, 420);

  const asset: StoredAsset = {
    id: assetId,
    blob: params.blob,
    mimeType: params.blob.type || `image/${params.format}`,
    width: params.width,
    height: params.height,
    byteLength: params.blob.size,
    createdAt: timestamp,
    kind: "export",
  };

  const item: StoredGalleryItem = {
    id,
    assetId,
    ...(await packThumbnail(thumbnailBlob)),
    kind: params.kind,
    format: params.format,
    title: params.title,
    templateId: params.templateId,
    projectId: params.projectId,
    favorite: false,
    collectionIds: [],
    timestamp,
    width: params.width,
    height: params.height,
    metadata: params.metadata,
  };

  const assetRow = await packAsset(asset);
  await db.transaction("rw", db.assets, db.gallery, async () => {
    await db.assets.put(assetRow);
    await db.gallery.put(item);
  });
  return item;
}

export async function listGalleryItems(options?: {
  kind?: StoredGalleryItem["kind"] | "all";
  favoritesOnly?: boolean;
  collectionId?: string;
  templateId?: string;
  search?: string;
  offset?: number;
  limit?: number;
}): Promise<{ items: StoredGalleryItem[]; total: number }> {
  const db = getDatabase();
  let results = db.gallery.orderBy("timestamp").reverse();
  if (options?.kind && options.kind !== "all") {
    results = results.filter((item) => item.kind === options.kind);
  }
  if (options?.favoritesOnly) {
    results = results.filter((item) => item.favorite);
  }
  if (options?.collectionId) {
    const collectionId = options.collectionId;
    results = results.filter((item) =>
      item.collectionIds.includes(collectionId),
    );
  }
  if (options?.templateId) {
    results = results.filter((item) => item.templateId === options.templateId);
  }
  if (options?.search) {
    const query = options.search.toLowerCase();
    results = results.filter(
      (item) =>
        item.title.toLowerCase().includes(query) ||
        (item.templateId?.toLowerCase().includes(query) ?? false),
    );
  }
  const total = await results.clone().count();
  const items = await results
    .offset(options?.offset ?? 0)
    .limit(options?.limit ?? total)
    .toArray();
  return { items, total };
}

export async function toggleGalleryFavorite(id: string): Promise<boolean> {
  const db = getDatabase();
  return db.transaction("rw", db.gallery, async () => {
    const item = await db.gallery.get(id);
    if (!item) return false;
    const next = !item.favorite;
    await db.gallery.update(id, { favorite: next });
    return next;
  });
}

export async function deleteGalleryItems(ids: string[]): Promise<void> {
  const db = getDatabase();
  await db.transaction("rw", db.gallery, db.assets, async () => {
    await db.gallery.bulkDelete(ids);
  });
  await cleanupOrphanedAssets();
}

export async function saveProject(
  document: StudioDocument,
  thumbnailBlob?: Blob,
): Promise<StoredProject> {
  const db = getDatabase();
  const now = Date.now();
  const existing = await db.projects.get(document.id);
  const project: StoredProject = {
    id: document.id,
    name: document.name,
    templateId: document.templateId,
    document: { ...document, updatedAt: now },
    ...(thumbnailBlob
      ? await packThumbnail(thumbnailBlob)
      : {
          thumbnailBlob: existing?.thumbnailBlob,
          thumbnailBytes: existing?.thumbnailBytes,
          thumbnailMimeType: existing?.thumbnailMimeType,
        }),
    favorite: existing?.favorite ?? false,
    collectionIds: existing?.collectionIds ?? [],
    createdAt: existing?.createdAt ?? document.createdAt ?? now,
    updatedAt: now,
  };
  await db.projects.put(project);
  return project;
}

export async function listProjects(): Promise<StoredProject[]> {
  return getDatabase().projects.orderBy("updatedAt").reverse().toArray();
}

export async function deleteProject(id: string): Promise<void> {
  const db = getDatabase();
  await db.projects.delete(id);
  await cleanupOrphanedAssets();
}

export async function saveDraft(draft: StoredDraft): Promise<void> {
  await getDatabase().drafts.put(draft);
}

export async function loadDraft(
  id = "active-studio",
): Promise<StoredDraft | undefined> {
  return getDatabase().drafts.get(id);
}

export async function clearDraft(id = "active-studio"): Promise<void> {
  await getDatabase().drafts.delete(id);
}

export async function listCollections(): Promise<StoredCollection[]> {
  return getDatabase().collections.orderBy("createdAt").toArray();
}

export async function createCollection(
  name: string,
): Promise<StoredCollection> {
  const collection: StoredCollection = {
    id: crypto.randomUUID(),
    name: name.trim().slice(0, 60) || "Untitled Collection",
    createdAt: Date.now(),
  };
  await getDatabase().collections.put(collection);
  return collection;
}

export async function assignGalleryItemToCollection(
  itemId: string,
  collectionId: string,
): Promise<void> {
  const db = getDatabase();
  const item = await db.gallery.get(itemId);
  if (!item) return;
  const set = new Set(item.collectionIds);
  if (set.has(collectionId)) set.delete(collectionId);
  else set.add(collectionId);
  await db.gallery.update(itemId, { collectionIds: Array.from(set) });
}

export async function saveCustomSticker(
  sticker: StoredCustomSticker,
): Promise<void> {
  const db = getDatabase();
  if (await db.supportsBlobWrites()) await db.customStickers.put(sticker);
  else {
    const { blob, ...metadata } = sticker;
    const row = { ...metadata, bytes: await blob.arrayBuffer() };
    await db.customStickers.put(row);
  }
}

export async function listCustomStickers(): Promise<StoredCustomSticker[]> {
  const rows = await getDatabase()
    .customStickers.orderBy("createdAt")
    .reverse()
    .toArray();
  return rows.map((row) => {
    if ("blob" in row) return row;
    const { bytes, ...metadata } = row;
    return { ...metadata, blob: new Blob([bytes], { type: row.mimeType }) };
  });
}

export async function deleteCustomSticker(id: string): Promise<void> {
  await getDatabase().customStickers.delete(id);
}

export async function saveCustomTemplate(
  template: StudioTemplate,
): Promise<void> {
  const parsed = parseCustomTemplate(template);
  await getDatabase().templates.put({ ...parsed, isCustom: true });
}

export async function listCustomTemplates(): Promise<StudioTemplate[]> {
  return getDatabase().templates.toArray();
}

export async function deleteCustomTemplate(id: string): Promise<void> {
  await getDatabase().templates.delete(id);
}

export async function saveEventProfile(profile: EventProfile): Promise<void> {
  const parsed = parseEventProfile(profile);
  await getDatabase().eventProfiles.put({
    id: parsed.id,
    profile: parsed,
    updatedAt: Date.now(),
  });
}

export async function listEventProfiles(): Promise<EventProfile[]> {
  const rows = await getDatabase()
    .eventProfiles.orderBy("updatedAt")
    .reverse()
    .toArray();
  return rows.map((row) => row.profile);
}

export async function deleteEventProfile(id: string): Promise<void> {
  await getDatabase().eventProfiles.delete(id);
}

export async function getPreference<T>(key: string, fallback: T): Promise<T> {
  try {
    const row = await getDatabase().preferences.get(key);
    return row ? (row.value as T) : fallback;
  } catch {
    return fallback;
  }
}

export async function setPreference(
  key: string,
  value: unknown,
): Promise<void> {
  await getDatabase().preferences.put({
    key,
    value,
    updatedAt: Date.now(),
  });
}

/**
 * Finds and deletes assets no longer referenced by any gallery item, project, or draft.
 */
export async function cleanupOrphanedAssets(): Promise<number> {
  const db = getDatabase();
  return db.transaction(
    "rw",
    db.gallery,
    db.projects,
    db.drafts,
    db.assets,
    async () => {
      const referenced = new Set<string>();
      const [gallery, projects, drafts, assetIds] = await Promise.all([
        db.gallery.toArray(),
        db.projects.toArray(),
        db.drafts.toArray(),
        db.assets.toCollection().primaryKeys(),
      ]);

      const addSource = (source?: string) => {
        if (source?.startsWith("asset:"))
          referenced.add(source.slice("asset:".length));
      };
      const addDocument = (document: StudioDocument) => {
        for (const photo of document.photos) {
          referenced.add(photo.assetId);
          addSource(photo.src);
          segmentationSources(photo.segmentation).forEach(addSource);
        }
        if (document.background.imageAssetId)
          referenced.add(document.background.imageAssetId);
        for (const layer of document.layers) {
          if (layer.type === "image" && layer.assetId)
            referenced.add(layer.assetId);
        }
      };

      for (const item of gallery) referenced.add(item.assetId);
      for (const project of projects) addDocument(project.document);
      for (const draft of drafts) {
        for (const photo of draft.photos) {
          referenced.add(photo.assetId);
          addSource(photo.src);
        }
        for (const src of draft.editorSources ?? []) addSource(src);
        if (draft.document) addDocument(draft.document);
      }

      const orphans = assetIds.filter((id) => !referenced.has(id));
      await db.assets.bulkDelete(orphans);
      return orphans.length;
    },
  );
}

export async function getStorageQuotaInfo(): Promise<StorageQuotaInfo> {
  const db = getDatabase();
  const [assetCount, galleryCount, projectCount] = await Promise.all([
    db.assets.count(),
    db.gallery.count(),
    db.projects.count(),
  ]);
  let usageBytes: number | undefined;
  let quotaBytes = 0;
  if (typeof navigator !== "undefined" && navigator.storage?.estimate) {
    try {
      const estimate = await navigator.storage.estimate();
      if (typeof estimate.usage === "number") usageBytes = estimate.usage;
      if (typeof estimate.quota === "number" && estimate.quota > 0) {
        quotaBytes = estimate.quota;
      }
    } catch {
      /* Fall back to the byte lengths of stored assets. */
    }
  }
  if (usageBytes === undefined) {
    let total = 0;
    await db.assets.orderBy("byteLength").eachKey((bytes) => {
      total += Number(bytes);
    });
    usageBytes = total;
  }
  return {
    usageBytes,
    quotaBytes,
    percentUsed: quotaBytes
      ? Math.min(100, Math.round((usageBytes / quotaBytes) * 100))
      : 0,
    assetCount,
    galleryCount,
    projectCount,
  };
}
