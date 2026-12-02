# Photo Booth

A browser photo studio built with Next.js, TypeScript and Fabric.js. Capture or
import photos, arrange and edit a strip, and export it as an image or print PDF.
Camera activation is explicit. The studio processes photos on your device.

## Run locally

Use Node.js 22 or newer.

```sh
npm ci --ignore-scripts
npm run dev
```

For a production build:

```sh
npm run build
PORT=3000 HOSTNAME=127.0.0.1 npm start
```

Next.js standalone output includes the /api/support server endpoint. Do not
replace this deployment with a static export.

The homepage introduces the studio at `/`. Use `/studio` to capture, import,
or edit photos, `/templates` to choose a layout, and `/gallery` to reopen
projects or view saved media on the current device.

## Verify

```sh
npm run verify
npx playwright install chromium
PORT=3020 HOSTNAME=127.0.0.1 npm start
npm run test:e2e
```

Run a production server at port 3020 for the browser tests, or set
`PHOTOBOOTH_URL` to the candidate URL. Browser tests use fake camera devices and
intercept support delivery; no unsolicited support messages are sent.
Run `PHOTOBOOTH_BROWSER=webkit npm run test:e2e` after installing the Playwright
WebKit browser for cross-browser checks. The synthetic camera recording fixtures
in the full suite use Chromium flags.

## Capabilities and data

- Choose a layout, import photos or enable a camera, and retake, replace, or
  rearrange individual shots. Sample mode uses the bundled demo photographs.
- The editor supports filters, per-photo adjustments, text, stickers, drawing,
  backgrounds, frames, and undo and redo. Save Project keeps an editable copy.
- Export a PNG, JPEG, supported WebP, print PDF, or photo GIF. Download original
  photos or save a project backup to move it to another browser.
- Drafts, projects, original photos, and the gallery use IndexedDB. The gallery
  migrates older `galleryPhotos` data and offers a raw backup when it encounters
  an unreadable record. Download important work before clearing browser data.
- After the production app has finished preparing the offline cache, previously
  saved drafts can be opened and edited without a connection. The browser
  controls home-screen installation.

See [implementation status](docs/IMPLEMENTATION_STATUS.md), [design decisions](DESIGN.md),
[redesign verification](docs/UI_REDESIGN.md), [asset provenance](docs/assets.md),
and [deployment instructions](docs/deployment.md).

## Support configuration

Set `WEB3FORMS_ACCESS_KEY` in the server runtime environment, and optionally set
`SUPPORT_EMAIL` (defaults to gmail@tedyfazrin.com). Never use a NEXT_PUBLIC key or
commit secrets. Missing configuration returns HTTP 503 with a direct email
option. Provider failures return HTTP 502 and preserve the form text.

## License

MIT, see [LICENSE](LICENSE).
