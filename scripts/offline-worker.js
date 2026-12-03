/* global self, caches, fetch, URL, Response, __OFFLINE_MANIFEST__ */
const { version, assets, routes } = __OFFLINE_MANIFEST__;
const cacheName = `photobooth-shell-${version}`;
const staticPaths = new Set(assets);
const pagePaths = new Set(routes);
const photoToolsCache = "photobooth-photo-tools-v1";
const toolPaths = new Set([
  "/local-vision/v1/selfie_segmenter.tflite",
  "/local-vision/v1/subject-segmentation.worker.mjs",
  "/local-vision/v1/vision_bundle.mjs",
  "/local-vision/v1/vision_wasm_module_internal.js",
  "/local-vision/v1/vision_wasm_module_internal.wasm",
  "/local-codecs/heif-v1/heif.worker.mjs",
  "/local-codecs/heif-v1/libheif.mjs",
]);

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(cacheName)
      .then((cache) => cache.addAll([...assets, ...routes])),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (
          (key.startsWith("photobooth-shell-") && key !== cacheName) ||
          (key.startsWith("photobooth-photo-tools-") && key !== photoToolsCache)
        )
          await caches.delete(key);
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("message", (event) => {
  if (event.data === "activate-update") event.waitUntil(self.skipWaiting());
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  if (event.request.mode === "navigate" && pagePaths.has(url.pathname)) {
    event.respondWith(
      fetch(event.request).catch(async () => {
        const cache = await caches.open(cacheName);
        return (await cache.match(url.pathname)) ?? Response.error();
      }),
    );
  } else if (!url.search && toolPaths.has(url.pathname)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(photoToolsCache);
        const stored = await cache.match(event.request);
        if (stored) return stored;
        const response = await fetch(event.request);
        if (response.ok) {
          await cache.put(event.request, response.clone()).catch(() => {});
        }
        return response;
      })(),
    );
  } else if (!url.search && staticPaths.has(url.pathname)) {
    event.respondWith(
      caches
        .open(cacheName)
        .then(
          async (cache) =>
            (await cache.match(event.request)) ?? fetch(event.request),
        ),
    );
  }
});
