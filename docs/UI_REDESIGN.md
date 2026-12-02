# Photobooth Studio UI redesign

## Modern memories recovery

The recovery starts from `f3b7294` on `feat/photobooth-studio`. Its browser
baseline showed a boxed-in hero, a camera between two permanent sidebars, a
mobile editor that put several rows of controls before the photo, small
template artwork, and a photo library that put project management first.

The new layout uses Geist and a violet and neutral palette in both themes.
The viewfinder owns the capture screen. Layout, camera hardware, and recovery
are independent presentation components. The editor opens with the
composition visible and keeps one contextual inspector behind the tool rail.
The template library makes locally saved layouts available under Custom, and
the gallery places saved photos ahead of editable projects. Export has one
proof and puts secondary controls inside Image options or Print options.

### Visual references inspected

| Reference | Applied principle |
| --- | --- |
| [Awwwards photography collection](https://www.awwwards.com/websites/photography/) | Its photography entries demonstrate how one crop establishes the visual hierarchy. The homepage gives the instant portrait most of the area. |
| [Apple Photos edit flow on Mobbin](https://mobbin.com/explore/flows/da47b2da-f094-46b9-9760-90bc109d948e) | The photo stays central while controls change beneath it. The editor uses a single tool rail and only opens the active tool. |
| [Captured on Framer](https://www.framer.com/marketplace/templates/captured/) | Large portrait imagery has room next to compact, direct type. The hero keeps the print independent of the headline and emphasizes one subject. |
| [Recent, linked from Godly](https://recent.design/?ref=godly) | The current redirect presented a collection in which artwork provides the variety. Template cards keep their metadata short and use the format's own image as the distinguishing feature. |
| [Apple Camera and Photos](https://www.apple.com/newsroom/2025/06/apple-elevates-the-iphone-experience-with-ios-26/) | Give camera modes and the shutter a stable home. Place context above the image, reserved for information and controls needed during capture. |
| [VisitKorea four-cut photography](https://japanese.visitkorea.or.kr/svc/sp/HallyuNew/contentsView.do?dataSetId=70&menuNm=tour&page=1&vcontsId=228864) | The strip is a shared keepsake. Show a print early and give users a short path from capture to a copy they can share. |

[Lapa Ninja’s photography index](https://www.lapa.ninja/category/photography/)
was available through the web index, while the live visual browser received
its Cloudflare block. No specific design depends on a Lapa screenshot.

### Component selection

- The existing Radix shadcn Tabs, Dialog, Button, Dropdown Menu and Vaul
  Drawer are restyled for the app. Embla, dnd kit, Sonner and the optional
  resizable desktop inspector remain in use.
- [Magic UI Blur Fade](https://magicui.design/docs/components/blur-fade)
  was adapted from its public registry source for changes to the sample
  portrait. The first hero paint is independent of that effect.
- [Animate UI Tabs](https://animate-ui.com/docs/primitives/animate-ui/tabs)
  informed the restrained active indicator. Capture mode selection uses
  the existing Motion package and accessible pressed buttons.
- [React Bits Animated Content](https://reactbits.dev/animations/animated-content),
  [Aceternity Direction Aware Hover](https://ui.aceternity.com/components/direction-aware-hover),
  [Origin UI](https://originui.com), and
  [Kibo UI Image Zoom](https://www.kibo-ui.com/components/image-zoom)
  were reviewed. The app retains its existing image viewer and one Motion
  stack. [Motion Primitives Animated Background](https://motion-primitives.com/docs/animated-background)
  was available through its public page HTML after the first lookup failed.
  Its shared highlight is the same interaction pattern used for camera modes.

### Visual review and corrections

The first redesigned camera screenshots showed the legacy button minimum
height flattening the shutter into an oval. The control now has an explicit
76px circle, and its mobile inset is measured in the browser. In the editor,
the first proof showed a shadow on the full canvas wrapper and a tool rail
pushed below a tall inspector. The canvas shadow now follows the actual
print, and the inspector scrolls within the stage height. The text drawer
puts font previews next to the text input. The mobile export tabs now share
one row so Project stays clear of the photo settings.

An actual Life Four-Cuts export reproduced the clipping visible in the
original thumbnail. The rounded Fabric clip now uses the slot's top-left
origin. The showcase thumbnail was regenerated through the app from the
existing local portraits.

### Screenshot matrix

The paired captures use the actual app at 390 × 844, 430 × 932, 768 × 1024,
1440 × 900, and 1920 × 1080 in light and dark. The state captures include the
camera inactive, ready, countdown, and completed states, plus the editor
filters, text and stickers, the mobile settings drawer, the template library,
the saved photo library, and the photo and print export dialogs.

- [Full before-and-after screenshot archive](../output/recovery/photobooth-modern-memories.zip)
- [Desktop comparison](../output/recovery/desktop-comparison.jpg)
- [Mobile comparison](../output/recovery/mobile-comparison.jpg)

The following scores are a self-review of the captured screens. The
dimensions are visual hierarchy, composition, typography, spacing, color,
photography, component consistency, interaction clarity, mobile, and identity.

| Screen | Hierarchy | Composition | Type | Spacing | Color | Photos | Consistency | Interaction | Mobile | Identity |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Home | 9 | 9 | 8 | 8 | 9 | 9 | 8 | 9 | 8 | 9 |
| Capture | 9 | 8 | 8 | 8 | 8 | 8 | 8 | 9 | 9 | 8 |
| Editor and drawers | 9 | 8 | 8 | 8 | 8 | 9 | 8 | 8 | 8 | 8 |
| Template library | 8 | 8 | 8 | 8 | 8 | 9 | 8 | 9 | 8 | 8 |
| Gallery and viewer | 8 | 8 | 8 | 8 | 8 | 8 | 8 | 8 | 8 | 8 |
| Export | 9 | 8 | 8 | 8 | 8 | 9 | 8 | 9 | 8 | 8 |

The earlier mobile export score for layout was 6 because of overlapping tabs.
The earlier template photo score was 7 because the Korean strip lost most of
each photo. The earlier editor spacing score was 7 because a tall inspector
pushed essential tools below the stage. The current scores reflect the
recaptured views after those fixes.

### Recovery verification

- Type check, lint, 38 unit tests, and the 16-page stand-alone production
  build passed. Both npm dependency audits reported zero vulnerabilities.
- All 30 Chromium scenarios passed, including the existing capture,
  photo editing, recovery, persistence, export, and offline flows. The suite
  also checks 320px reflow, 200% text sizing, and the new mobile shutter and
  rounded-slot regressions.
- All 12 selected WebKit scenarios passed. Firefox exited before creating a
  page because its Playwright profile folder was unavailable.
- The axe checks passed on the tested pages and editor states. The light
  and dark screenshot matrices completed without horizontal overflow or
  browser console errors.

[Chromium results](../output/recovery/chromium-results.json) ·
[WebKit results](../output/recovery/webkit-results.json) ·
[Firefox launch output](../output/recovery/firefox-results.json)

Some secondary controls such as camera capability fields and specialist layer
inputs still use native form elements. New public and advanced editor copy is
mostly English. The browser camera evidence uses controlled fixtures. Testing
with physical cameras and actual printed output remains separate.

## Previous redesign history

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
