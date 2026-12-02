import {
  getDatabase,
  packAsset,
  packThumbnail,
  unpackAsset,
  type StoredAsset,
  type StoredAssetRow,
  type StoredDraft,
} from "./database";
import { blobToDataUrl, dataUrlToBlob } from "./migration";
import { migrateStudioDocument, parseCustomTemplate } from "@/lib/schemas";
import type {
  FilterPresetId,
  StudioDocument,
  StudioTemplate,
} from "@/types/studio";

const ASSET_PREFIX = "asset:";
const SAMPLE_URL = /^\/samples\/0[1-6]\.jpg$/;

export interface WorkspaceSnapshot {
  templateId: string;
  photos: string[];
  document: StudioDocument | null;
  editorSources: string[];
  sampleMode: boolean;
  editing: boolean;
  capturePreset?: FilterPresetId;
}

export class WorkspaceAssets {
  private assets = new Map<string, Promise<StoredAsset>>();

  registerImport(src: string, blob: Blob, file: File) {
    this.assets.set(src, Promise.resolve(this.createPhoto(blob, file)));
  }

  registerArchivePhoto(blob: Blob, original?: File) {
    const src = URL.createObjectURL(blob);
    this.assets.set(src, Promise.resolve(this.createPhoto(blob, original)));
    return src;
  }

  async getOriginal(src: string): Promise<{ blob: Blob; name?: string }> {
    if (SAMPLE_URL.test(src)) {
      const response = await fetch(src);
      if (!response.ok) throw new Error("Could not read sample photo");
      return { blob: await response.blob() };
    }
    const asset = await this.resolve(src);
    return { blob: asset.originalBlob ?? asset.blob, name: asset.originalName };
  }

  releaseUrls() {
    for (const src of this.assets.keys()) {
      if (src.startsWith("blob:")) URL.revokeObjectURL(src);
    }
  }

  forget() {
    this.releaseUrls();
    this.assets.clear();
  }

  private createPhoto(blob: Blob, original?: File): StoredAsset {
    return {
      id: crypto.randomUUID(),
      blob,
      ...(original
        ? { originalBlob: original, originalName: original.name }
        : {}),
      mimeType: blob.type,
      byteLength: blob.size + (original?.size ?? 0),
      kind: "photo",
      createdAt: Date.now(),
    };
  }

  private resolve(src: string): Promise<StoredAsset> {
    const known = this.assets.get(src);
    if (known) return known;
    const pending = Promise.resolve().then(() => {
      if (!src.startsWith("data:image/"))
        throw new Error("Invalid local photo source");
      return this.createPhoto(dataUrlToBlob(src));
    });
    this.assets.set(src, pending);
    void pending.catch(() => this.assets.delete(src));
    return pending;
  }

  async prepare(snapshot: WorkspaceSnapshot) {
    const assets = new Map<string, StoredAsset>();
    const storeSource = async (src: string) => {
      if (SAMPLE_URL.test(src)) return src;
      const asset = await this.resolve(src);
      assets.set(asset.id, asset);
      return ASSET_PREFIX + asset.id;
    };
    const prepareDocument = async (
      doc: StudioDocument,
    ): Promise<StudioDocument> => {
      const photos = await Promise.all(
        doc.photos.map(async (photo) => {
          const src = await storeSource(photo.src);
          const original = photo.segmentation?.maskAssetId;
          const originalRef = original
            ? await storeSource(original)
            : undefined;
          const assetRef = originalRef ?? src;
          return {
            ...photo,
            assetId: assetRef.startsWith(ASSET_PREFIX)
              ? assetRef.slice(ASSET_PREFIX.length)
              : photo.assetId,
            src,
            segmentation: photo.segmentation && {
              ...photo.segmentation,
              maskAssetId: originalRef,
            },
          };
        }),
      );
      return migrateStudioDocument({ ...doc, photos });
    };
    const [photos, editorSources, document] = await Promise.all([
      Promise.all(snapshot.photos.map(storeSource)),
      Promise.all(snapshot.editorSources.map(storeSource)),
      snapshot.document ? prepareDocument(snapshot.document) : undefined,
    ]);
    return { photos, editorSources, document, assets: [...assets.values()] };
  }

  async hydrate(draft: StoredDraft): Promise<WorkspaceSnapshot> {
    const db = getDatabase();
    const sources = new Map<string, Promise<string>>();
    const readSource = (ref: string) => {
      if (SAMPLE_URL.test(ref) || ref.startsWith("data:image/"))
        return Promise.resolve(ref);
      if (!ref.startsWith(ASSET_PREFIX))
        return Promise.reject(new Error("Invalid saved photo reference"));
      const id = ref.slice(ASSET_PREFIX.length);
      const known = sources.get(id);
      if (known) return known;
      const reading = db.assets.get(id).then(async (row) => {
        if (!row) throw new Error("A locally saved photo is missing");
        const asset = unpackAsset(row);
        const src = await blobToDataUrl(asset.blob);
        this.assets.set(src, Promise.resolve(asset));
        return src;
      });
      sources.set(id, reading);
      return reading;
    };
    const doc = draft.document ? migrateStudioDocument(draft.document) : null;
    const document = doc && {
      ...doc,
      photos: await Promise.all(
        doc.photos.map(async (photo) => ({
          ...photo,
          src: await readSource(photo.src),
          segmentation: photo.segmentation && {
            ...photo.segmentation,
            maskAssetId: photo.segmentation.maskAssetId
              ? await readSource(photo.segmentation.maskAssetId)
              : undefined,
          },
        })),
      ),
    };
    const photos = draft.photos.length
      ? await Promise.all(
          draft.photos.map((photo) =>
            readSource(photo.src || ASSET_PREFIX + photo.assetId),
          ),
        )
      : (document?.photos.map(
          (photo) => photo.segmentation?.maskAssetId ?? photo.src,
        ) ?? []);
    return {
      templateId: draft.templateId,
      photos,
      editorSources: draft.editorSources
        ? await Promise.all(draft.editorSources.map(readSource))
        : photos,
      document,
      sampleMode: draft.sampleMode,
      editing: Boolean(draft.editing && document),
      capturePreset: draft.capturePreset,
    };
  }
}

async function addAssets(assets: StoredAssetRow[]) {
  const table = getDatabase().assets;
  const existing = await table.bulkGet(assets.map((asset) => asset.id));
  await table.bulkAdd(assets.filter((_, index) => !existing[index]));
}

export async function persistWorkspace(
  id: string,
  snapshot: WorkspaceSnapshot,
  registry: WorkspaceAssets,
) {
  const { photos, editorSources, document, assets } =
    await registry.prepare(snapshot);
  const rows = await Promise.all(assets.map(packAsset));
  const db = getDatabase();
  await db.transaction("rw", db.drafts, db.assets, async () => {
    await addAssets(rows);
    await db.drafts.put({
      id,
      templateId: snapshot.templateId,
      photos: photos.map((src) => ({
        src,
        assetId: src.startsWith(ASSET_PREFIX)
          ? src.slice(ASSET_PREFIX.length)
          : src,
      })),
      editorSources,
      document,
      sampleMode: snapshot.sampleMode,
      editing: snapshot.editing,
      capturePreset: snapshot.capturePreset,
      updatedAt: Date.now(),
    });
  });
}

export async function persistWorkspaceProject(
  snapshot: WorkspaceSnapshot,
  registry: WorkspaceAssets,
  template?: StudioTemplate,
  thumbnail?: Blob,
) {
  const { document, assets } = await registry.prepare(snapshot);
  if (!document)
    throw new Error("Open an editable composition before saving a project");
  const rows = await Promise.all(assets.map(packAsset));
  const preview = thumbnail ? await packThumbnail(thumbnail) : undefined;
  const db = getDatabase();
  await db.transaction("rw", db.projects, db.assets, db.templates, async () => {
    await addAssets(rows);
    if (template) await db.templates.add(parseCustomTemplate(template));
    const existing = await db.projects.get(document.id);
    await db.projects.put({
      id: document.id,
      document,
      name: document.name,
      templateId: document.templateId,
      ...(preview ?? {
        thumbnailBlob: existing?.thumbnailBlob,
        thumbnailBytes: existing?.thumbnailBytes,
        thumbnailMimeType: existing?.thumbnailMimeType,
      }),
      favorite: existing?.favorite ?? false,
      collectionIds: existing?.collectionIds ?? [],
      createdAt: existing?.createdAt ?? document.createdAt,
      updatedAt: Date.now(),
    });
  });
}
