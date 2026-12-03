import { strFromU8, strToU8, unzipSync, zipSync, type Unzipped } from "fflate";
import { ALL_STUDIO_TEMPLATES } from "@/engine/composition/templates";
import {
  mapSegmentationSources,
  originalPhotoSource,
  segmentationSources,
} from "@/engine/segmentation/photo-sources";
import {
  MAX_ARCHIVE_BYTES,
  MAX_ARCHIVE_ENTRIES,
  MAX_SINGLE_ENTRY_BYTES,
  MAX_UNCOMPRESSED_BYTES,
  isAllowedImageMagicBytes,
  validateArchiveEntryMap,
} from "@/lib/archive-security";
import {
  migrateStudioDocument,
  parseArchiveManifest,
  parseCustomTemplate,
} from "@/lib/schemas";
import { svgToDataUrl } from "@/lib/sanitize-svg";
import { isHeifMime } from "@/lib/heif-format";
import type { ProjectArchiveManifest, StudioTemplate } from "@/types/studio";
import { dataUrlToBlob } from "./migration";
import {
  persistWorkspaceProject,
  type WorkspaceAssets,
  type WorkspaceSnapshot,
} from "./workspace";

const EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
  "image/heic": "heic",
  "image/heif": "heif",
  "image/heic-sequence": "heic",
  "image/heif-sequence": "heif",
};
const ASSET_FILE = /^assets\/[a-zA-Z0-9-]{1,80}\.(jpg|png|webp|avif|heic|heif)$/;

function readArchive(bytes: Uint8Array): Unzipped {
  const names = new Set<string>();
  let size = 0;
  const entries = unzipSync(bytes, {
    filter: (file) => {
      if (
        names.has(file.name) ||
        names.size >= MAX_ARCHIVE_ENTRIES ||
        (!["manifest.json", "project.json", "template.json"].includes(
          file.name,
        ) &&
          !ASSET_FILE.test(file.name))
      ) {
        throw new Error("Unexpected entry in the project archive");
      }
      const entrySize = file.compression === 0 ? file.size : file.originalSize;
      size += entrySize;
      if (
        entrySize > MAX_SINGLE_ENTRY_BYTES ||
        size > MAX_UNCOMPRESSED_BYTES ||
        ![0, 8].includes(file.compression)
      ) {
        throw new Error("Project archive exceeds extraction limits");
      }
      names.add(file.name);
      return true;
    },
  });
  validateArchiveEntryMap(entries);
  return entries;
}

function requireRaster(bytes: Uint8Array | undefined, mime: string, original = false): Blob {
  if (
    !bytes ||
    (!original && isHeifMime(mime)) ||
    !Object.hasOwn(EXTENSIONS, mime) ||
    !isAllowedImageMagicBytes(bytes, mime)
  ) {
    throw new Error("Project archive contains an invalid image");
  }
  return new Blob([Uint8Array.from(bytes)], { type: mime });
}

export async function exportProjectArchive(
  snapshot: WorkspaceSnapshot,
  registry: WorkspaceAssets,
  template: StudioTemplate,
) {
  const prepared = await registry.prepare(snapshot);
  const document = prepared.document;
  if (!document) throw new Error("No editable project is open");
  const entries: Record<string, Uint8Array> = {};
  const assetFiles: ProjectArchiveManifest["assetFiles"] = [];
  const paths = new Map<string, string>();
  const addBlob = async (id: string, blob: Blob) => {
    const extension = EXTENSIONS[blob.type];
    if (
      !extension ||
      !Object.hasOwn(EXTENSIONS, blob.type) ||
      blob.size > MAX_SINGLE_ENTRY_BYTES
    ) {
      throw new Error(
        "A project photo exceeds the archive format or size limit",
      );
    }
    const path = `assets/${id}.${extension}`;
    entries[path] = new Uint8Array(await blob.arrayBuffer());
    return path;
  };
  const addSource = async (source: string) => {
    const cached = paths.get(source);
    if (cached) return cached;
    const id = crypto.randomUUID();
    const asset = prepared.assets.find((item) => source === `asset:${item.id}`);
    const { blob } = asset ?? (await registry.getOriginal(source));
    const path = await addBlob(id, blob);
    const originalPath = asset?.originalBlob
      ? await addBlob(`${id}-original`, asset.originalBlob)
      : undefined;
    assetFiles.push({
      assetId: id,
      path,
      mimeType: blob.type,
      byteLength: blob.size,
      originalPath,
      originalName: asset?.originalName,
      originalMimeType: asset?.originalBlob?.type,
    });
    paths.set(source, path);
    return path;
  };

  for (const photo of document.photos) {
    photo.src = await addSource(photo.src);
    photo.segmentation = await mapSegmentationSources(photo.segmentation, addSource);
  }
  // Preserve the order of source photos independently from edited versions.
  const sources: string[] = [];
  for (const source of prepared.photos) sources.push(await addSource(source));
  const manifest: ProjectArchiveManifest = {
    format: "photobooth-project-archive",
    version: 1,
    documentId: document.id,
    documentName: document.name,
    exportedAt: Date.now(),
    assetFiles,
  };
  entries["manifest.json"] = strToU8(JSON.stringify(manifest));
  entries["project.json"] = strToU8(
    JSON.stringify({ ...document, sourcePhotos: sources }),
  );
  if (template.isCustom)
    entries["template.json"] = strToU8(JSON.stringify(template));
  validateArchiveEntryMap(entries);
  const zipped = zipSync(entries, { level: 0 });
  if (zipped.byteLength > MAX_ARCHIVE_BYTES)
    throw new Error("Project archive exceeds 80 MB");
  return new Blob([Uint8Array.from(zipped)], { type: "application/zip" });
}

async function validateInlineImage(source: string, allowSvg = false) {
  if (!source.startsWith("data:image/"))
    throw new Error("Project images must be embedded in the archive");
  const blob = dataUrlToBlob(source);
  if (allowSvg && blob.type === "image/svg+xml") {
    return svgToDataUrl(await blob.text());
  }
  requireRaster(
    new Uint8Array(await blob.slice(0, 16).arrayBuffer()),
    blob.type,
  );
  return source;
}

export async function importProjectArchive(
  file: Blob,
  registry: WorkspaceAssets,
) {
  if (file.size > MAX_ARCHIVE_BYTES)
    throw new Error("Project archive exceeds 80 MB");
  const entries = readArchive(new Uint8Array(await file.arrayBuffer()));
  if (!entries["manifest.json"] || !entries["project.json"])
    throw new Error("Project archive is missing required files");
  const manifest = parseArchiveManifest(
    JSON.parse(strFromU8(entries["manifest.json"])),
  );
  const raw = JSON.parse(strFromU8(entries["project.json"])) as Record<
    string,
    unknown
  >;
  const document = migrateStudioDocument(raw);
  if (document.id !== manifest.documentId)
    throw new Error("Project identifier does not match its archive");

  const importedTemplate = entries["template.json"]
    ? parseCustomTemplate(JSON.parse(strFromU8(entries["template.json"])))
    : null;
  if (importedTemplate && importedTemplate.id !== document.templateId) {
    throw new Error("Project does not match its template");
  }
  const template = importedTemplate
    ? {
        ...importedTemplate,
        id: `custom-${crypto.randomUUID()}`,
        isCustom: true,
        category: "custom" as const,
      }
    : ALL_STUDIO_TEMPLATES.find((item) => item.id === document.templateId);
  if (
    !template ||
    document.photos.length !== template.photoCount ||
    template.geometry.width !== document.dimensions.width ||
    template.geometry.height !== document.dimensions.height ||
    document.photos.some(
      (photo, index) => photo.slotId !== template.geometry.slots[index]?.id,
    )
  ) {
    throw new Error("Project does not match a supported template");
  }
  if (document.background.imageSrc)
    document.background.imageSrc = await validateInlineImage(
      document.background.imageSrc,
    );
  for (const layer of document.layers) {
    if (layer.type === "sticker" || layer.type === "image")
      layer.src = await validateInlineImage(
        layer.src,
        layer.type === "sticker",
      );
  }

  const rasters = new Map<string, { blob: Blob; original?: File }>();
  for (const reference of manifest.assetFiles) {
    if (
      !ASSET_FILE.test(reference.path) ||
      rasters.has(reference.path) ||
      entries[reference.path]?.byteLength !== reference.byteLength
    ) {
      throw new Error("Missing or inconsistent project photo");
    }
    const blob = requireRaster(entries[reference.path], reference.mimeType);
    let original: File | undefined;
    if (reference.originalPath) {
      if (!ASSET_FILE.test(reference.originalPath))
        throw new Error("Invalid original photo reference");
      const mime = reference.originalMimeType ?? Object.keys(EXTENSIONS).find((key) =>
        reference.originalPath?.endsWith(`.${EXTENSIONS[key]}`),
      );
      if (!mime || !Object.hasOwn(EXTENSIONS, mime) || !reference.originalPath.endsWith(`.${EXTENSIONS[mime]}`)) {
        throw new Error("Unsupported original photo format");
      }
      const originalBlob = requireRaster(
        entries[reference.originalPath],
        mime,
        true,
      );
      original = new File(
        [originalBlob],
        reference.originalName || "original",
        { type: originalBlob.type },
      );
    }
    rasters.set(reference.path, { blob, original });
  }
  const referencedPhotos = Array.isArray(raw.sourcePhotos)
    ? raw.sourcePhotos
    : document.photos.map(originalPhotoSource);
  const required = [
    ...referencedPhotos,
    ...document.photos.flatMap((photo) => [photo.src, ...segmentationSources(photo.segmentation)]),
  ];
  if (
    referencedPhotos.length !== template.photoCount ||
    required.some(
      (source) => typeof source !== "string" || !rasters.has(source),
    )
  ) {
    throw new Error("A referenced photo is missing from the project");
  }
  const loaded = new Map<string, string>();
  const restoreSource = (path: string) => {
    const prior = loaded.get(path);
    if (prior) return prior;
    const raster = rasters.get(path)!;
    const src = registry.registerArchivePhoto(raster.blob, raster.original);
    loaded.set(path, src);
    return src;
  };
  for (const photo of document.photos) {
    photo.src = restoreSource(photo.src);
    photo.segmentation = await mapSegmentationSources(photo.segmentation, restoreSource);
  }
  document.id = crypto.randomUUID();
  document.templateId = template.id;
  const photos = referencedPhotos.map((source) =>
    restoreSource(String(source)),
  );
  const snapshot: WorkspaceSnapshot = {
    templateId: template.id,
    photos,
    editorSources: photos,
    document,
    sampleMode: document.sampleMode,
    editing: true,
  };
  const customTemplate = importedTemplate ? template : undefined;
  await persistWorkspaceProject(snapshot, registry, customTemplate);
  return { snapshot, customTemplate };
}
