# Photobooth Studio P0 implementation

Baseline source is `de4c48fb89c244890a4feb7575d3c3b9b8f53139`. The release
candidate was prepared locally on `main` per the repository owner's branch
preference. The public health check reported `c35ed43` on 4 December 2026.

## Baseline

- [x] Confirm the current local and remote revision, open backlog, and existing
  workspace files. The uncommitted Finder and local tooling files are outside
  the change.
- [x] Run `npm ci --ignore-scripts` and `npm run verify`. Type checking, lint,
  all 38 unit tests, the production dependency audit, and the build passed.
- [x] Record browsers against the isolated standalone baseline on port 3060.
  Chromium passed 30 scenarios and WebKit passed 12 selected scenarios.
  Firefox reproduced `Could not find profile folder`. Two scenarios passed
  after pointing Firefox at a fresh app-data directory. The screenshots and
  JSON results are in `output/p0/baseline/`.
- [x] Measure packaged static bundles. The baseline contains 2,976,444 bytes
  of JavaScript (929,951 bytes gzip) and 98,132 bytes of CSS (19,053 bytes gzip).
  These totals include asynchronous chunks.

## Implementation and acceptance

| Area | Status and evidence |
| --- | --- |
| Background removal | Real MediaPipe inference in a same-origin worker. The editor supports transparent, blurred, solid, gradient, and uploaded backgrounds. Browser tests check the mask, original asset, undo/redo, and fresh inference after an offline reload. |
| HEIC/HEIF | Native-first, with a local libheif worker fallback. Browser tests covered rotation metadata, a missing MIME label, invalid containers, offline reuse, downloads, and byte-for-byte project ZIP round-trips. |
| Filters | Live preview, photo thumbnails, editor and export reuse the same filter configuration and pixel operations. Bounded canvas previews can fall back to CSS. Edited GIF playback uses photo filters, crop, flips and replacements. The still-export test samples all 23 presets. |
| Localization | Eight selectable languages now cover the public homepage, layout guides, navigation, studio, template library and builder, main editor tools, gallery, export, command menu, and offline and recovery UI. Dictionary tests cover key and placeholder parity. Some legacy artwork and style names still need copy review. |
| UI and color tools | The shared photo tools, color picker, format selectors, capture settings, and export controls preserve the existing studio design. The color picker has touch, keyboard, swatch, typed value and supported opacity controls. It commits one history step. |
| Camera | The stream negotiation uses device/facing preferences, handles actual frame-size changes, and applies the grid and mirror to the visible frame. Browser evidence uses a synthetic camera. The device matrix tracks physical testing. |
| Firefox | A temporary app-data home resolves the macOS Playwright profile startup error. Browser-specific synthetic-camera tests use Chromium. |
| Print | Verified six PDF MediaBoxes, full-page classic 2 × 6 placement, A4 multi-copy crop marks, raster size, and reported effective PPI. Physical measurement remains open. |

## Architecture and delivery

- [Person segmentation and assets](SEGMENTATION.md) records the model, license,
  worker design, bounds, cache behavior, and known accuracy limits.
- [HEIF import](IMAGE_IMPORT.md) records the decoder version, separately
  preserved originals, and its bundled license.
- [Device matrix](DEVICE_TEST_MATRIX.md) separates Playwright and synthetic
  camera runs from physical checks.
- [Print verification](PRINT_VERIFICATION.md) records measured PDF boxes
  and the physical print procedure.
- [Release and rollback](deployment.md) describes activation after approval.
  The standalone build stages the pinned model and codec. The app needs the
  same runtime environment as the previous release and retains IndexedDB
  schema version 2. Release and rollback each require their matching service
  worker and static assets.

### Rendering and localization

Filter presets initialize the saved per-photo adjustment values. Manual
changes update those values. The shared canvas pipeline applies the saved
adjustments, deterministic grain, and resolution-aware blur. Live camera
preview processes the selected filter on a canvas no larger than 384 pixels
on its long edge, with at least 80 ms between updates. Still exports share
the editor's Fabric rendering path, within the export canvas bounds.
The GIF encoder uses individually edited square photo frames.

The studio retains its existing language preference. Typed locale tables,
placeholder checks, locale-aware numbers and dates, and the document's
`lang` attribute support the eight languages. The automated layout matrix
checks 320, 390, 430, 768, 1,024, and 1,440 px in both themes.

## Final verification

`npm run verify` passed type checking, lint, all 59 unit tests, production
dependency auditing, and the standalone build. A full dependency audit
reported zero known vulnerabilities. The packaged health route and the
same-origin Wasm and HEIF asset routes responded successfully.

| Playwright engine | Passed | Skipped | Failed |
| --- | ---: | ---: | ---: |
| Chromium | 37 | 0 | 0 |
| WebKit | 32 | 5 | 0 |
| Firefox | 32 | 5 | 0 |

The five skips on WebKit and Firefox cover four Chromium synthetic
camera fixtures and the Chromium pixel comparison. Shared cases include
axe accessibility checks, mobile touch, keyboard editing, offline draft
recovery and segmentation, HEIF round-trips, and actual downloads.
Reports are in `output/p0/complete-{chromium,webkit,firefox}.json`.

## Performance and evidence

| Packaged static bundles | Baseline | P0 candidate |
| --- | ---: | ---: |
| JavaScript, raw | 2,976,444 B | 3,193,353 B |
| JavaScript, gzip | 929,951 B | 1,024,947 B |
| CSS, raw | 98,132 B | 99,613 B |
| CSS, gzip | 19,053 B | 19,299 B |

The measurements sum all emitted static files of each type, including
asynchronous chunks. Gzip JavaScript grew by 10.2%. A single page uses a
subset of those files.

The optional worker code loads on demand. The local MediaPipe model is
249,537 bytes, its Wasm binary is 14,665,738 bytes, and the HEIF wrapper
including its Wasm is 3,397,950 bytes before HTTP compression. None of
these paths is in the startup precache. The editor stages a mask from at
most 2,048 px on its long edge and the importer creates a working photo of
at most 2,400 px on its long edge. Physical mobile performance and field
Web Vitals are unmeasured.

JSON results and baseline screenshots are saved under `output/p0/`.
The reports include local inference and HEIF timings from click or file
selection to the visible result. These are individual desktop observations
using a local standalone server and a small HEIF fixture.

| Engine | Cold segmentation | Cached offline segmentation | First HEIF import | Offline HEIF replacement |
| --- | ---: | ---: | ---: | ---: |
| Chromium (HEIF fallback) | 835 ms | 502 ms | 331 ms | 384 ms |
| WebKit (native HEIF) | 844 ms | 423 ms | 208 ms | 161 ms |
| Firefox (HEIF fallback) | 2,029 ms | 1,092 ms | 1,303 ms | 1,684 ms |

Measured classic-strip exports took 218 ms for PNG and 302 ms for JPEG.
Samples for the six PDF formats took 184–511 ms each. The timing includes the
download starting in Playwright and varies with browser load and paper size.

## Visual evidence

The local `output/p0/evidence/` folder contains screenshots for comparison.

- `segmentation-before.png` and `segmentation-after.png` use the same sample portrait.
- `heif-editor.png` shows the rotated HEIF image in its editable layout.
- `color-picker.png` and `mobile-color-picker.png` show keyboard and touch workflows.
- `mobile-templates-de.png` and `mobile-home-ja.png` show localized mobile layouts.
- `a4-preview.png` shows an A4 print sheet with crop marks.

## Remaining verification

- [ ] Run the front and rear physical camera checks in iOS Safari and
  Android Chrome, including installed mode, permission recovery, orientation,
  crop, and native sharing.
- [ ] Print and measure actual output with at least one supported printer.
- [ ] Complete the final copy review of legacy artwork and style labels.
- [ ] Review the remaining legacy form controls and continue separating
  responsibilities in the editor and studio coordinators.
