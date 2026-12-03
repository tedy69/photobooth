# Photobooth 3.0 implementation status

This report records the 2 December 2026 integration baseline.
[P0_IMPLEMENTATION_STATUS.md](P0_IMPLEMENTATION_STATUS.md) tracks the subsequent
core-product work. [ROADMAP.md](ROADMAP.md) keeps the planned release sequence.
[capability-audit.md](capability-audit.md) describes the published starting point.

## Starting point

The local checkout already contained the versioned document and template
models, camera controls, Fabric renderer, editor tools, IndexedDB repositories,
and GIF and motion modules. The studio still passed the old composition to the
editor and treated an asynchronous gallery write as a boolean. The inherited
checkout passed 37 unit tests and the production dependency audit. Type checking,
lint, and the production build failed before the integration.

The production health endpoint reported revision
`0e4579b35d6ed63c052fd96c02a00beae3d5a34d` on 2 December. Its support-provider
configuration was disabled. The changes below describe the 3.0 candidate.

## P0 Foundation and studio

- [x] Reconcile the working tree with the product brief and restore the build.
- [x] Integrate the versioned, validated document, template geometry, Fabric preview and export rendering, and 50-entry editor history.
- [x] Store local drafts, editable projects, and gallery exports in IndexedDB. Keep the source bytes of imported photos.
- [x] Migrate legacy gallery data. Commit the verified records before removing a fully migrated legacy copy. Preserve incomplete legacy data and expose a raw download. Remember migrated IDs so deleting a gallery item cannot resurrect it.
- [x] Add device photo import, drop, replacement, reorder, and original-photo downloads.
- [x] Connect camera-device, resolution, and frame-rate selection. Display negotiated settings and try the default camera once after an active stream ends. Show zoom, exposure, torch, focus, and white balance controls when the active track advertises them.
- [x] Integrate the editor's non-destructive filter and adjustment controls, pan and zoom, text, layers, stickers, drawing, frames, backgrounds, and footer caption.
- [x] Expose built-in Korean, instant-photo, and film layouts, including 3 × 3 and social presets.
- [x] Restore PNG and JPEG workflows and expose WebP when the browser can encode it. High resolution uses up to 2× scale within canvas limits.
- [x] Prepare shareable image files for native Web Share where the browser accepts the selected format.
- [ ] Finish translation coverage. Indonesian and Korean include core capture, project, draft, export size, and history actions. Some advanced tools use English.
- [ ] Verify physical cameras, phone browsers, and assistive technologies. The automated camera suite uses synthetic media and mock hardware capabilities.

## P1 Local projects, gallery, and distribution

- [x] Save, reopen, and delete editable projects. Download and import ZIP backups that include photos and custom templates used by the project.
- [x] Add gallery thumbnails, filtering, favorites, pagination, and orphan cleanup.
- [x] Connect the custom template builder to local storage and actual output geometry.
- [x] Provide print PDFs with selectable paper sizes, copies and crop marks.
- [x] Export a GIF from the source photos. Record a camera GIF with the capture countdown and encoding progress.
- [x] Register a standalone production service worker. Cache studio shells, assets, and local samples. Offer an update action and support offline draft editing after preparation.
- [x] Add usable Korean four-cut, instant-photo, and collage routes with canonical URLs and a sitemap of reachable pages.
- [ ] Grid print controls still need bleed, orientation, and physical device checks.
- [ ] Gallery collections, bulk selection, and cross-tab draft editing need more product work.
- [ ] Standalone custom-template JSON transfer, template favorites and full localized SEO.
- [ ] Real local subject segmentation was missing at this baseline. See the [P0 implementation record](P0_IMPLEMENTATION_STATUS.md) for the MediaPipe implementation.
- [ ] Full Firefox, WebKit, iOS, and Android coverage. See the verification record for the executed smoke tests.

## P2 Motion and events

- [x] Expose silent camera clip recording where Canvas and MediaRecorder support a usable WebM or MP4 profile. The result uses the actual recorded MIME type.
- [ ] Boomerang capture, animated strip video export, and broader physical video format verification.
- [ ] Smart or hands-free capture with local face or gesture detection.
- [ ] Event profiles, a dedicated kiosk, idle reset, isolated kiosk gallery, and event print settings.

## P3 Optional infrastructure

- [ ] Expiring share links, cloud backups, and cross-device sync need an authenticated storage and retention service. Existing sharing uses the browser's file-sharing interface.

## Architecture and privacy

- `components/photo-booth.tsx` coordinates capture, import, editing, and the gallery. `hooks/use-camera.ts` owns stream and track lifecycle.
- `types/studio.ts` defines the versioned document. Zustand keeps an in-memory editing history. Fabric renders the interactive viewport and a separate export surface.
- `storage/workspace.ts` converts photo sources to Blob records and persists stable asset references. If browser IndexedDB rejects Blob writes, the storage adapter uses binary arrays and restores Blobs on read. `hooks/use-studio-draft.ts` sequences local writes and offers recovery after reload. The initial autosave is debounced, so use the saved status before closing an active tab.
- `storage/project-archive.ts` bounds ZIP entry sizes before extraction, validates photo payloads and the document, sanitizes imported SVG data, and commits valid records transactionally.
- `engine/export/` and `engine/animation/` load format-specific work on demand. Service worker caching is limited to the packaged studio shell and public assets. User photos and exports use browser storage or local downloads.
- In an incomplete legacy migration the legacy backup may still contain migrated photos. The raw backup is exposed so users can recover unmatched records.

## Verification

The production candidate passed a clean `npm ci --ignore-scripts` followed by
`npm run verify`. Type checking, lint, 38 unit tests, and the packaged standalone
build passed. The full and production dependency audits reported zero
vulnerabilities after the Vitest, TypeScript ESLint, and cross-spawn updates.

The Chromium suite exercised 24 scenarios, including the original workflows,
all eight locales, automated axe scans, draft and project recovery,
local ZIP backups, actual PDF/WebP/GIF/video files, and a mocked native file
share. Five WebKit smoke scenarios covered migration, import and recovery, ZIP
backups, offline editing, and the support interface. Playwright Firefox exited
before running the scenarios because it could not open the browser profile.
Camera and video verification used a synthetic camera. Support submissions
used mocks.

An additional Chromium check confirmed that a fully migrated legacy gallery
opens after reload and the original-photo ZIP contains the exact imported
bytes.

Local screenshot evidence is in `output/` after the Chromium suite runs.
The camera screenshot shows the synthetic test feed. The editor and template
screenshots use the bundled sample photographs.

## Performance measurement

Three Chromium visits in new browser contexts on an unthrottled local machine
reached the load event in 86–330 ms, with a median of 114 ms. The initial home
view loaded ten scripts totaling 262 KiB encoded and 862 KiB decoded before
offline preparation. A Chromium visit to the published revision loaded eight
scripts totaling 251 KiB encoded and 822 KiB decoded. The candidate's encoded
JavaScript was about 4% larger in these visits. The hosts use separate runtime
environments, so only the script sizes are compared.

The candidate precaches 49 static assets totaling about 2.5 MiB before
compression, plus five studio HTML routes. The editor, PDF, project archive,
and motion code load on demand. Field LCP, INP, CLS, and physical mobile
performance still need measurement.

See [deployment.md](deployment.md) for the unchanged VPS release workflow,
support environment variables, the packaged service worker, and browser storage
behavior during rollback.
