import Dexie, { type EntityTable } from "dexie";
import type {
  EventProfile,
  FilterPresetId,
  StudioDocument,
  StudioTemplate,
} from "@/types/studio";

export interface StoredAsset {
  id: string;
  blob: Blob;
  originalBlob?: Blob;
  originalName?: string;
  mimeType: string;
  width?: number;
  height?: number;
  byteLength: number;
  createdAt: number;
  kind: "photo" | "export" | "sticker" | "background" | "mask";
}

export type StoredAssetRow = Omit<StoredAsset, "blob" | "originalBlob"> &
  (
    | { blob: Blob; originalBlob?: Blob }
    | {
        bytes: ArrayBuffer;
        originalBytes?: ArrayBuffer;
        originalMimeType?: string;
      }
  );

export interface StoredProject {
  id: string;
  name: string;
  templateId: string;
  document: StudioDocument;
  thumbnailBlob?: Blob;
  thumbnailBytes?: ArrayBuffer;
  thumbnailMimeType?: string;
  favorite: boolean;
  collectionIds: string[];
  createdAt: number;
  updatedAt: number;
}

export interface StoredGalleryItem {
  id: string;
  assetId: string;
  thumbnailBlob?: Blob;
  thumbnailBytes?: ArrayBuffer;
  thumbnailMimeType?: string;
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

export interface StoredDraft {
  id: string; // e.g. "active-studio"
  templateId: string;
  photos: Array<{ assetId: string; src?: string }>;
  document?: StudioDocument;
  editorSources?: string[];
  editing?: boolean;
  capturePreset?: FilterPresetId;
  photoPresets?: (FilterPresetId | null)[];
  sampleMode: boolean;
  updatedAt: number;
}

export interface StoredCustomSticker {
  id: string;
  name: string;
  mimeType: "image/png" | "image/svg+xml" | "image/webp";
  blob: Blob;
  tags: string[];
  createdAt: number;
}

type StoredCustomStickerRow = Omit<StoredCustomSticker, "blob"> &
  ({ blob: Blob } | { bytes: ArrayBuffer });

export interface StoredCollection {
  id: string;
  name: string;
  createdAt: number;
}

export interface StoredPreference {
  key: string;
  value: unknown;
  updatedAt: number;
}

export interface StoredEventProfile {
  id: string;
  profile: EventProfile;
  updatedAt: number;
}

export class PhotoboothDatabase extends Dexie {
  assets!: EntityTable<StoredAssetRow, "id">;
  projects!: EntityTable<StoredProject, "id">;
  gallery!: EntityTable<StoredGalleryItem, "id">;
  drafts!: EntityTable<StoredDraft, "id">;
  templates!: EntityTable<StudioTemplate, "id">;
  customStickers!: EntityTable<StoredCustomStickerRow, "id">;
  collections!: EntityTable<StoredCollection, "id">;
  preferences!: EntityTable<StoredPreference, "key">;
  eventProfiles!: EntityTable<StoredEventProfile, "id">;
  private blobSupport: Promise<boolean> | undefined;

  constructor(name = "photobooth-studio-db") {
    super(name);
    this.version(1).stores({
      assets: "id, kind, createdAt",
      projects: "id, templateId, favorite, updatedAt, createdAt",
      gallery: "id, kind, templateId, favorite, timestamp, projectId",
      drafts: "id, updatedAt",
      templates: "id, category, name",
      customStickers: "id, name, createdAt",
      collections: "id, name, createdAt",
      preferences: "key, updatedAt",
      eventProfiles: "id, updatedAt",
    });
    this.version(2).stores({ assets: "id, kind, createdAt, byteLength" });
  }

  supportsBlobWrites() {
    this.blobSupport ??= this.transaction("rw", this.preferences, async () => {
      const key = "media-blob-write-test";
      await this.preferences.put({
        key,
        value: new Blob(["probe"]),
        updatedAt: Date.now(),
      });
      await this.preferences.delete(key);
      return true;
    }).catch(() => false);
    return this.blobSupport;
  }
}

const encodedAssets = new WeakMap<StoredAsset, Promise<StoredAssetRow>>();

export async function packAsset(asset: StoredAsset): Promise<StoredAssetRow> {
  if (await getDatabase().supportsBlobWrites()) return asset;
  let pending = encodedAssets.get(asset);
  if (!pending) {
    const { blob, originalBlob, ...metadata } = asset;
    pending = Promise.all([
      blob.arrayBuffer(),
      originalBlob?.arrayBuffer(),
    ]).then(([bytes, originalBytes]) => ({
      ...metadata,
      bytes,
      originalBytes,
      originalMimeType: originalBlob?.type,
    }));
    encodedAssets.set(asset, pending);
  }
  return pending;
}

export function unpackAsset(row: StoredAssetRow): StoredAsset {
  if ("blob" in row) return row;
  const { bytes, originalBytes, originalMimeType, ...metadata } = row;
  return {
    ...metadata,
    blob: new Blob([bytes], { type: row.mimeType }),
    originalBlob: originalBytes
      ? new Blob([originalBytes], { type: originalMimeType })
      : undefined,
  };
}

export async function packThumbnail(thumbnailBlob?: Blob) {
  if (!thumbnailBlob || (await getDatabase().supportsBlobWrites()))
    return { thumbnailBlob };
  return {
    thumbnailBytes: await thumbnailBlob.arrayBuffer(),
    thumbnailMimeType: thumbnailBlob.type,
  };
}

export function unpackThumbnail(item: StoredGalleryItem | StoredProject) {
  const { thumbnailBlob, thumbnailBytes, thumbnailMimeType } = item;
  return (
    thumbnailBlob ??
    (thumbnailBytes
      ? new Blob([thumbnailBytes], { type: thumbnailMimeType })
      : undefined)
  );
}

let dbInstance: PhotoboothDatabase | null = null;

export function isIndexedDBAvailable(): boolean {
  return typeof indexedDB !== "undefined";
}

export function getDatabase(): PhotoboothDatabase {
  if (!isIndexedDBAvailable()) {
    throw new Error("IndexedDB is unavailable in this environment");
  }
  if (!dbInstance) {
    dbInstance = new PhotoboothDatabase();
  }
  return dbInstance;
}

export function resetDatabaseInstanceForTests(): void {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
}

export function isQuotaExceededError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const err = error as {
    name?: string;
    code?: number;
    inner?: { name?: string };
  };
  return (
    err.name === "QuotaExceededError" ||
    err.code === 22 ||
    err.inner?.name === "QuotaExceededError"
  );
}
