import { isAllowedImageMagicBytes } from "@/lib/archive-security";
import {
  getDatabase,
  packAsset,
  type StoredAsset,
  type StoredGalleryItem,
} from "./database";

export interface LegacyGalleryPhoto {
  id: string;
  src: string;
  timestamp: number;
  metadata?: {
    hasStickers?: boolean;
    stickerCount?: number;
    sample?: boolean;
  };
}

export interface MigrationReport {
  status: "skipped" | "completed" | "partial" | "failed";
  totalRecords: number;
  migratedCount: number;
  corruptCount: number;
  errors: string[];
}

export const LEGACY_GALLERY_KEY = "galleryPhotos";
const MIGRATION_PREF_KEY = "legacy-gallery-migration-v1";

export function dataUrlToBlob(dataUrl: string): Blob {
  const match = dataUrl.match(/^data:([^;,]+)?(;base64)?,(.*)$/);
  if (!match) {
    throw new Error("Invalid data URL format");
  }
  const mime = match[1] || "image/png";
  const isBase64 = Boolean(match[2]);
  const data = match[3] ?? "";
  if (isBase64) {
    const binary = atob(data);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new Blob([bytes], { type: mime });
  }
  return new Blob([decodeURIComponent(data)], { type: mime });
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Failed to read Blob as data URL"));
    };
    reader.onerror = () =>
      reject(reader.error ?? new Error("FileReader error"));
    reader.readAsDataURL(blob);
  });
}

export function validateLegacyRecord(
  item: unknown,
): item is LegacyGalleryPhoto {
  if (!item || typeof item !== "object") return false;
  const record = item as Record<string, unknown>;
  return (
    typeof record.id === "string" &&
    record.id.length > 0 &&
    typeof record.src === "string" &&
    /^data:image\/(png|jpeg|webp);base64,/.test(record.src) &&
    typeof record.timestamp === "number" &&
    Number.isFinite(record.timestamp) &&
    Math.abs(record.timestamp) <= 8.64e15
  );
}

/**
 * Idempotently migrates legacy localStorage `galleryPhotos` entries into IndexedDB.
 * Preserves localStorage data until every valid entry is verified in IndexedDB.
 */
export async function migrateLegacyLocalStorageGallery(): Promise<MigrationReport> {
  if (typeof window === "undefined" || typeof localStorage === "undefined") {
    return {
      status: "skipped",
      totalRecords: 0,
      migratedCount: 0,
      corruptCount: 0,
      errors: [],
    };
  }

  let raw: string | null = null;
  try {
    raw = localStorage.getItem(LEGACY_GALLERY_KEY);
  } catch (err) {
    return {
      status: "failed",
      totalRecords: 0,
      migratedCount: 0,
      corruptCount: 0,
      errors: [
        err instanceof Error ? err.message : "localStorage inaccessible",
      ],
    };
  }

  if (!raw) {
    return {
      status: "skipped",
      totalRecords: 0,
      migratedCount: 0,
      corruptCount: 0,
      errors: [],
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return {
      status: "failed",
      totalRecords: 0,
      migratedCount: 0,
      corruptCount: 1,
      errors: ["Legacy gallery JSON is malformed; original data preserved."],
    };
  }

  if (!Array.isArray(parsed)) {
    return {
      status: "failed",
      totalRecords: 1,
      migratedCount: 0,
      corruptCount: 1,
      errors: [
        "Legacy gallery root value is not an array; original data preserved.",
      ],
    };
  }

  const db = getDatabase();
  const errors: string[] = [];
  const records = new Map<
    string,
    { asset: StoredAsset; item: StoredGalleryItem }
  >();

  for (const [index, entry] of parsed.entries()) {
    try {
      if (!validateLegacyRecord(entry) || records.has(entry.id)) {
        throw new Error("Invalid record or duplicate identifier");
      }
      const blob = dataUrlToBlob(entry.src);
      if (
        !isAllowedImageMagicBytes(
          new Uint8Array(await blob.slice(0, 16).arrayBuffer()),
          blob.type,
        )
      ) {
        throw new Error("Image contents do not match the declared format");
      }
      const assetId = `legacy-asset-${entry.id}`;
      const format =
        blob.type === "image/jpeg"
          ? "jpeg"
          : blob.type === "image/webp"
            ? "webp"
            : "png";
      records.set(entry.id, {
        asset: {
          id: assetId,
          blob,
          mimeType: blob.type,
          byteLength: blob.size,
          createdAt: entry.timestamp,
          kind: "export",
        },
        item: {
          id: entry.id,
          assetId,
          kind: "strip",
          format,
          title: "Saved Photo Strip",
          favorite: false,
          collectionIds: [],
          timestamp: entry.timestamp,
          metadata: { ...entry.metadata, legacyMigrated: true },
        },
      });
    } catch {
      errors.push(`Could not migrate legacy photo ${index + 1}.`);
    }
  }

  const corruptCount = errors.length;
  if (!records.size && corruptCount) {
    return {
      status: "failed",
      totalRecords: parsed.length,
      migratedCount: 0,
      corruptCount,
      errors,
    };
  }

  try {
    const packed = await Promise.all(
      [...records].map(async ([id, { asset, item }]) => ({
        id,
        item,
        asset: await packAsset(asset),
      })),
    );
    await db.transaction(
      "rw",
      db.assets,
      db.gallery,
      db.preferences,
      async () => {
        const preference = await db.preferences.get(MIGRATION_PREF_KEY);
        const savedIds = Array.isArray(preference?.value)
          ? preference.value
          : [];
        const knownIds = new Set<string>(
          savedIds.filter((id) => typeof id === "string"),
        );
        for (const { id, asset, item } of packed) {
          // Partial migrations keep the legacy source. Remember migrated IDs so a
          // user deleting an imported photo cannot have it reappear on reload.
          if (knownIds.has(id)) continue;
          const previous = await db.gallery.get(id);
          if (
            previous &&
            (previous.assetId !== asset.id ||
              !previous.metadata?.legacyMigrated)
          ) {
            throw new Error(
              `A gallery photo already uses the legacy identifier ${id}.`,
            );
          }
          if (!previous || !(await db.assets.get(asset.id))) {
            await db.assets.put(asset);
            await db.gallery.put(previous ?? item);
          }
          const persisted = await db.assets.get(asset.id);
          if (
            persisted?.byteLength !== asset.byteLength ||
            !(await db.gallery.get(id))
          ) {
            throw new Error(`Could not verify migrated photo ${id}.`);
          }
          knownIds.add(id);
        }
        await db.preferences.put({
          key: MIGRATION_PREF_KEY,
          value: [...knownIds],
          updatedAt: Date.now(),
        });
      },
    );
    if (
      corruptCount === 0 &&
      localStorage.getItem(LEGACY_GALLERY_KEY) === raw
    ) {
      localStorage.removeItem(LEGACY_GALLERY_KEY);
    }
  } catch (error) {
    return {
      status: "failed",
      totalRecords: parsed.length,
      migratedCount: 0,
      corruptCount,
      errors: [
        ...errors,
        error instanceof Error ? error.message : "Gallery migration failed.",
      ],
    };
  }

  return {
    status: corruptCount > 0 ? "partial" : "completed",
    totalRecords: parsed.length,
    migratedCount: records.size,
    corruptCount,
    errors,
  };
}
