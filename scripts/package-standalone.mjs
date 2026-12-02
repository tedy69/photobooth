import { cp, mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { URL } from "node:url";
await mkdir(".next/standalone/.next", { recursive: true });
await cp("public", ".next/standalone/public", { recursive: true });
await cp(".next/static", ".next/standalone/.next/static", { recursive: true });

const staticFiles = await readdir(".next/static", {
  recursive: true,
  withFileTypes: true,
});
const sampleFiles = await readdir("public/samples");
const previewFiles = await readdir("public/previews");
const assets = [
  ...staticFiles
    .filter((entry) => entry.isFile() && !entry.name.endsWith(".map"))
    .map((entry) =>
      `/${entry.parentPath}/${entry.name}`.replace("/.next/", "/_next/"),
    ),
  ...sampleFiles.map((name) => `/samples/${name}`),
  ...previewFiles.map((name) => `/previews/${name}`),
  "/logo.svg",
  "/favicon.svg",
  "/manifest.json",
  "/apple-touch-icon.png",
  "/android-chrome-192x192.png",
  "/android-chrome-512x512.png",
];
const version = (await readFile(".next/BUILD_ID", "utf8")).trim();
const { routes: prerendered } = JSON.parse(
  await readFile(".next/prerender-manifest.json", "utf8"),
);
const routes = [
  "/",
  "/demo",
  "/studio",
  "/gallery",
  "/templates",
  ...Object.keys(prerendered).filter(
    (path) => prerendered[path].srcRoute === "/[studio]",
  ),
];
const source = await readFile(
  new URL("./offline-worker.js", import.meta.url),
  "utf8",
);
const manifest = JSON.stringify({ version, assets, routes });
await writeFile(
  ".next/standalone/public/sw.js",
  source.replace("= __OFFLINE_MANIFEST__;", `= ${manifest};`),
);
