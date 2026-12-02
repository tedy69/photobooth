# Photobooth Studio UI redesign

Baseline `004917a` on `feat/photobooth-studio`. Design and implementation
progress are recorded here. The previous product backlog remains in
[IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md).

## Worklist

- [x] Inspect the branch and run the clean-install verification baseline.
- [x] Capture baseline browser evidence at 375, 390, 430, 768, 1024, 1440, and 1920px.
- [x] Add Tailwind v4 tokens, local fonts, and the adapted shadcn component system.
- [x] Separate the public homepage from the functional studio, templates, and local library.
- [x] Build an editorial landing page using actual sample exports and an Embla showcase.
- [x] Add camera modes, Motion countdown, filter carousel, and sortable session filmstrip.
- [x] Add a resizable editor, tools, mobile inspector drawer, project controls, zoom, and sortable layers.
- [x] Add the searchable template library and a live custom builder preview.
- [x] Add library filters, project cards, context menus, and a larger media viewer.
- [x] Add a responsive export dialog and PDF sheet proof using shared placement geometry.
- [x] Add context-aware commands and project-save notifications.
- [x] Capture browser and visual verification for this checkpoint.
- [ ] Finish translation of new public and advanced workspace strings.
- [ ] Expand per-template rendered preview coverage beyond the featured collection.

## Architecture

`/(workspace)` contains the persistent client workspace shared by `/studio`
and `/gallery`. The homepage, template library, demo, generator pages,
and legal/support routes are independent. Selecting a featured template
passes the key to the studio. Homepage camera and file selection transfer an
explicit browser-local intent without sending device images to the server.
The existing draft recovery handles work stored before leaving the workspace.

`components/photo-booth.tsx` coordinates the session and retains the committed
document as its single editing source. Gallery, filmstrip, filter carousel,
keyboard commands, editor layout, and export presentation are separate
components. Fabric coordinates and rendering stay in the existing engine.
Print positioning moved to `engine/export/print-layout.ts` so the dialog and
PDF use the same sheet dimensions and placement calculations.

`app/globals.css` scopes the legacy native control rules to the existing
workspace and document pages. New components use theme tokens and Tailwind
utilities. Retained camera, gallery, and editor styling lives in
`app/studio-ui.css`. Fresh preview assets in `public/previews` are compact JPEG
versions of the app's Fabric exports using the existing sample photographs.

## Foundations

The shadcn imports are adapted from the Radix New York v4 registry. See
[shadcn Next.js installation](https://ui.shadcn.com/docs/installation/next)
and [Tailwind v4](https://ui.shadcn.com/docs/tailwind-v4). The installed versions
are pinned in the repository lockfile.

| Area | Foundation |
| --- | --- |
| Primitives | shadcn source, Radix, class-variance-authority, clsx, tailwind-merge |
| Navigation and interaction | Command via cmdk, Vaul drawer, Sonner, Lucide |
| Capture and templates | Embla carousel, dnd kit, Motion |
| Editor | react-resizable-panels, dnd kit and the existing Fabric viewport |
| Typography | Fontsource Geist, Geist Mono, and Instrument Serif |

The landing and gallery favor stable photography over animated marquees.
References from optional registries informed motion and card behavior without
introducing another primitive foundation.

| Installed package | Version |
| --- | --- |
| Tailwind CSS, Tailwind PostCSS | 4.3.5 |
| Radix UI | 1.8.1 |
| Motion | 14.14.0 |
| Lucide React | 1.86.0 |
| Embla React | 8.6.0 |
| dnd kit React | 0.5.3 |
| React Resizable Panels | 4.27.0 |
| Vaul | 1.1.2 |
| Sonner | 2.0.8 |
| cmdk | 1.1.1 |

Component source in `components/ui` includes Accordion, Alert Dialog, Button,
Command, Dialog, Drawer, Dropdown Menu, Input, Resizable, Select, Slider,
Tabs, and Tooltip. `AdaptiveDialog` gives workflows the same content in a
desktop dialog and a touch drawer at smaller widths.

## Feature coverage

| Workflow | Implementation |
| --- | --- |
| Capture | Explicit permission, sample mode, 5-second auto strip, retake, replacement, file import, camera controls, and filmstrip sorting |
| Editing | Existing Fabric composition, filters, crop, vignette, text, sticker and drawing tools. Light, Color and Effects adjustments use Radix sliders with numeric fields and reset controls. |
| Templates | Searchable built-in catalog with responsive detail, local custom builder with live proof, and saved custom layouts in the studio |
| Library | Local projects and media, filtering, favorites, context menus, keyboard viewer navigation, and legacy gallery migration |
| Export | Original images, project archive, image outputs, print PDF proof and download, GIF, short camera clips, and runtime-gated sharing |
| Storage and offline | IndexedDB drafts, restore, legacy migration and standalone service-worker cache |

## Verification

Baseline clean install, `npm run verify`, and 24 Chromium scenarios passed.
Baseline browser artifacts are in `output/redesign/before`. Captures use bundled
sample files or controlled camera media. The new standalone service worker
includes the added static routes, fonts, and preview assets. It starts on the
first page visit, including the homepage.

The candidate's type check, lint, 38 unit tests, production dependency audit,
and 16-page production build passed. The audit reported zero vulnerabilities.
The final Chromium run passed all 28 scenarios. WebKit passed all 10 selected
scenarios. The included axe scans returned zero violations on the tested views.

- [Chromium results](../output/e2e-results.json)
- [WebKit results](../output/e2e-results-webkit.json)
- [Firefox launch failure](../output/e2e-results-firefox.json)

The redesign preserves the branch’s Chromium regression scenarios and adds
coverage for mobile template navigation, commands, homepage import, keyboard
resizing, manual adjustments, and keyboard drag handles. The browser checks
include axe scans, 320–1440px layout checks, 200% text sizing, all supported
language choices, both themes, export signatures and dimensions, and an actual
offline reload. Playwright WebKit uses the PNG export fallback when the browser
reports no WebP encoder. Firefox Nightly exited before page creation with
`Could not find profile folder`.

### Browser evidence

Chromium production screenshots are organized in `output/redesign/before` and
`output/redesign/after` at 375, 390, 430, 768, 1024, 1440, and 1920px. The state
captures include the camera permission affordance, controlled media, countdown,
builder, editor and inspectors, gallery viewer, export dialog, and print sheet.
There are separate mobile capture, light editor, dark editor and drawer views.
The branch baseline had inline export controls. Its export screenshot is the
comparison for the new separate print proof.

[Download the screenshot archive](../output/redesign/photobooth-before-and-after.zip).

| View | Before | After |
| --- | --- | --- |
| Homepage | [1440px](../output/redesign/before/home-1440.png) | [1440px](../output/redesign/after/home-1440.png), [390px](../output/redesign/after/home-390.png) |
| Camera | [Ready](../output/redesign/before/camera-ready.png) | [Ready](../output/redesign/after/camera-ready.png), [mobile](../output/redesign/after/camera-mobile.png) |
| Editor | [Desktop](../output/redesign/before/editor-desktop.png) | [Desktop](../output/redesign/after/editor-desktop.png), [mobile dark](../output/redesign/after/editor-mobile-dark.png) |
| Templates | [Picker](../output/redesign/before/templates.png) | [Library](../output/redesign/after/templates-1440.png), [builder](../output/redesign/after/custom-template-builder.png) |
| Gallery | [Gallery](../output/redesign/before/gallery.png) | [Library](../output/redesign/after/gallery.png), [viewer](../output/redesign/after/gallery-viewer.png) |
| Export | [Inline controls](../output/redesign/before/export.png) | [Export](../output/redesign/after/export.png), [print proof](../output/redesign/after/print-preview.png) |

### Performance

Cold 1440px Chromium visits against localhost standalone builds with service
workers blocked. Sizes are compressed resource bodies and exclude service-worker
precache downloads. Local timing samples in
[`after/metrics.json`](../output/redesign/after/metrics.json) document the
test environment. They are not field Core Web Vitals. The baseline's first
capture logged React hydration error #418. Its repeated measurement and the
candidate routes returned no console errors or failed requests.

| Route | JS | CSS | Fonts | Images |
| --- | ---: | ---: | ---: | ---: |
| Baseline / | 265.0 KiB | 4.3 KiB | 0 KiB | 208.3 KiB |
| Homepage | 324.8 KiB | 17.5 KiB | 93.4 KiB | 494.8 KiB |
| Studio | 457.2 KiB | 17.5 KiB | 71.8 KiB | 208.3 KiB |
| Templates | 333.8 KiB | 17.5 KiB | 71.8 KiB | 789.1 KiB |
| Gallery | 464.9 KiB | 17.5 KiB | 28.7 KiB | 0.7 KiB |

### Remaining scope

- New public copy, advanced inspector labels, and some workspace actions need
  translation across the supported languages.
- The template library uses eight pre-rendered sample exports plus sample previews
  generated from template geometry. Local custom layouts are available from the
  studio picker. The public library does not list them.
- Some editor forms still use legacy native controls. Searchable fonts,
  richer color controls, and a layer context menu remain open items.
- The workspace coordinator and editor still contain legacy interactions.
  Further decomposition and CSS migration remain open.
- The camera was checked with controlled fixtures. Actual devices and OS print
  dialogs require device testing.

The candidate uses the existing standalone Next.js deployment. A release needs
the packaged service worker, public preview assets, and the existing runtime
support configuration. This redesign was verified locally.
