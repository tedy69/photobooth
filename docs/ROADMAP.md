# Photobooth 3.0 Engineering Roadmap

This roadmap tracks the incremental evolution of Photobooth from v2.0.0 into a complete, privacy-first digital photography studio while preserving all existing production capabilities, standalone deployment, and the warm paper-and-contact-sheet identity in `DESIGN.md`.

See the [P0 implementation and verification record](P0_IMPLEMENTATION_STATUS.md)
for completed work, browser results, and remaining hardware checks.

## Release Sequence

### Release 2.1 — Foundation & Storage
- Repository audit, dependency vulnerability remediation (`next@16.4.6`, `ws` update -> 0 prod audit vulnerabilities).
- Versioned `StudioDocument` model (`schemaVersion: 1`) with Zod runtime validation and forward migrations.
- Dexie.js IndexedDB persistence (`assets`, `projects`, `gallery`, `drafts`, `templates`, `customStickers`, `collections`, `preferences`) with Blob storage, quota reporting, orphan cleanup, and non-destructive idempotent migration from `localStorage.galleryPhotos`.
- Project autosave & interrupted draft recovery.
- Advanced camera engine (device enumeration, front/rear/USB switching, resolution selection with actual negotiated readout, hardware controls where supported, devicechange recovery).
- Device photo import (file picker, drag-and-drop, orientation handling, validation, safe downsampling, slot replacement, reordering).

### Release 2.2 — Creative Studio & Rendering
- Incremental Fabric.js rendering pipeline with decoded image LRU cache, stable object IDs, cancellation safety, and separate preview vs export surfaces.
- Bounded Zustand command history (undo/redo with `Cmd/Ctrl+Z` and `Cmd/Ctrl+Shift+Z`).
- Shared deterministic filter pipeline (Classic, Analog, Modern presets + 15 manual adjustments) matching live preview and final export.
- Non-destructive per-photo pan, zoom, rotation, flip, and crop.
- Custom typography & configurable/removable strip caption and date stamping.
- Freehand drawing & handwriting layer (pen, pencil, marker, highlighter, eraser) stored as vector strokes.
- Expanded backgrounds (custom colors, gradients, paper/film textures, blurred photo background, uploaded image) and configurable frames.
- Layer management (reorder, lock, visibility, duplicate, delete, opacity, align/center, snap guides).

### Release 2.3 — Template Studio
- Geometry-separated `StudioTemplate` architecture (`TemplateGeometry` + `TemplateTheme`).
- Classic strips, Korean photobooth (Life Four-Cuts, Two-Column Four-Cut, Couple Strip, Minimal Portrait), Polaroid collages, 3×3 / 3×4 grids, Social Media sizes, Editorial layouts, Event themes, and Utility ID/Passport formatting sheets (with explicit non-compliance disclaimer).
- Template browser with categories, search, favorites, recents, and geometry-accurate previews.
- Custom template builder with JSON import/export and dimension validation.
- Expanded 36+ SVG sticker library across categories + custom PNG & sanitized SVG uploads.

### Release 2.4 — Motion & Local Intelligence
- Web Worker GIF capture and photo-strip GIF export via `gifenc` (ping-pong, reverse, loop, FPS, quality, size estimate, progress, cancellation).
- Capability-detected `MediaRecorder` motion/boomerang capture & animated strip video export (WebM / MP4 where supported).
- Privacy-preserving local AI person segmentation (lazy-loaded MediaPipe ImageSegmenter with explicit download/processing state, cancellation, feathering, background replacement/blur, and honest hair/low-light limitations).
- Optional local smart capture assistance (luminance low-light check, sharpness blur check, browser/local face framing & optional gesture/smile trigger with cooldown and zero biometric retention).

### Release 2.5 — Platform, Printing, Localization & SEO
- Multi-format export engine (PNG, JPEG, WebP, individual photos, ZIP archive, Print-ready PDF via lazy-loaded `jsPDF` with physical dimensions, PPI, bleed, crop marks, multi-up sheets, and browser print view).
- Native Web Share API & Copy to Clipboard.
- Complete PWA with versioned Service Worker (`public/sw.js`), offline shell, offline gallery/editing, update prompt, and offline status indicator.
- Indonesian (`id`) and Korean (`ko`) localizations alongside `en`, `es`, `fr`, `de`, `ja`, `zh`.
- Technical SEO, AEO, and LLMO (`app/sitemap.ts`, `app/robots.ts`, `public/llms.txt`, JSON-LD `WebApplication`/`FAQPage`/`BreadcrumbList`, and functional search-intent studio pages).

### Release 3.0 — Events, Kiosk & Final QA
- Reusable Event Profiles (Weddings, Birthdays, Graduations, Corporate) with import/export.
- Dedicated Kiosk Mode (`/kiosk`) with fullscreen capture, large touch controls, auto-reset idle timer, gallery isolation, and admin hold/PIN exit.
- Full unit, integration, accessibility (`axe-core`), visual, and Playwright E2E regression suite.
