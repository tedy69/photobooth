# Photobooth Studio

Make a Korean four-cut with friends, give an old photo the instant-print
treatment, or fit nine favorites into a collage. Add a frame, a date, or a
hand-drawn heart, then print a strip or send everyone a copy.

**[Open the photo booth](https://photobooth.tedyfazrin.com/studio)** ·
[Try with sample photos](https://photobooth.tedyfazrin.com/demo) ·
[Browse templates](https://photobooth.tedyfazrin.com/templates) ·
[Star or contribute](#star-or-contribute)

[![Photobooth Studio homepage with sample instant prints and photo strips](docs/images/photobooth-home.webp)](https://photobooth.tedyfazrin.com/)

## Make your first strip

Select **Try demo** to load sample photos, then use **Take Photo** to fill the
strip. Select **Edit photo strip** to add a filter or a sticker, then open
**Export** to download it. The sample demo works without camera access.

- **Take your own shots.** Set a countdown and use your camera, or import photos
  from your device, including HEIC and HEIF. Retake, replace, or reorder individual shots.
- **Change the look.** Try classic strips, Korean four-cuts, film frames, and
  collage grids. Adjust each photo, remove a portrait background, or add text,
  stickers, and drawings.
- **Print it or send a copy.** Export PNG, JPEG, or WebP where supported, make
  an animated GIF, or download a print PDF.

![Photobooth editor with a four-photo strip and the filter panel open](docs/images/strip-editor.webp)

The studio processes photos in your browser and saves drafts and projects on
your device. Download a project backup to move an editable strip to another
browser or keep a copy before clearing site data.

## Star or contribute

Enjoyed making a strip? Click **Star** at the top of this repository.
[Share a strip or suggest a layout in Discussions](https://github.com/tedy69/photobooth/discussions),
[report a bug](https://github.com/tedy69/photobooth/issues/new?template=bug_report.md),
or [fork the project](https://github.com/tedy69/photobooth/fork) to build on it.

## Run locally

Photobooth uses Next.js, TypeScript, and Fabric.js. Use Node.js 22 or newer.

```sh
npm ci --ignore-scripts
npm run dev
```

Open [localhost:3000](http://localhost:3000). The studio is at `/studio`, layouts
are at `/templates`, and saved work is at `/gallery`. Once the production build
has prepared its offline cache, you can reopen and edit saved drafts offline.

For production, run the standalone Node.js build to keep `/api/support`
available.

```sh
npm run build
PORT=3000 HOSTNAME=127.0.0.1 npm start
```

## Verify changes

```sh
npm run verify
npx playwright install chromium
PORT=3020 HOSTNAME=127.0.0.1 npm start
```

With the server running, run `npm run test:e2e` in a second terminal. Set
`PHOTOBOOTH_URL` to test another server. The test suite simulates the camera and
intercepts support delivery. Install the matching Playwright browser and set
`PHOTOBOOTH_BROWSER=webkit` or `PHOTOBOOTH_BROWSER=firefox` to run the shared
workflows there. Chromium provides the synthetic camera recording fixtures.

## Self-hosting and project notes

To enable the support form, set `WEB3FORMS_ACCESS_KEY` in the server runtime
environment. Set `SUPPORT_EMAIL` to override the default recipient
(`gmail@tedyfazrin.com`). Keep the provider key server-side. The support page
offers direct email when the provider key is absent.

- [Deployment and rollback](docs/deployment.md)
- [Implementation status](docs/IMPLEMENTATION_STATUS.md)
- [P0 implementation and verification](docs/P0_IMPLEMENTATION_STATUS.md)
- [Design decisions](DESIGN.md) and [redesign verification](docs/UI_REDESIGN.md)
- [Sample photos and artwork](docs/assets.md)

## License

The code is [MIT licensed](LICENSE).
