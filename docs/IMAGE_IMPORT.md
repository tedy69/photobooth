# Local photo import

The studio accepts JPEG, PNG, WebP, AVIF, HEIC, and HEIF. It identifies HEIF
using the file-type box and compatible brands in the actual bytes. File-picker
extensions help select a photo, and signature and decode checks determine
whether it opens.

The browser tries an orientation-aware native decoder first. If native HEIF
decoding fails, it loads a same-origin worker with libheif 1.23.7 from the
CSP-compatible source bundled with `heic-to` 1.6.7. The worker selects the
primary still image and resizes the result for editing. The separate codec
can be cached after its first successful load. A Live Photo import uses
the primary still image.

The fallback uses HEIF container rotation and mirror properties. It keeps
the original EXIF metadata in the saved source file. Applying EXIF rotation
again after rendering HEIF transforms could rotate the image twice.
[libheif metadata and decoding](https://github.com/strukturag/libheif)

The test fixtures are synthetic color swatches. `landscape.heic` is 180 × 120.
`rotated.heic` has the same encoded size with a 90° clockwise item property
and displays at 120 × 180. macOS Playwright WebKit decoded the fixture
natively. Chromium and Firefox exercised the local codec and cached it
for offline use. Native HEIF behavior on a physical iPhone remains part
of the device checks.

Working photos are bounded to 2,400 pixels on their longer edge. HEIF inputs
are capped at 25 MB to fit the existing per-entry project archive limit.
The decoder also bounds source dimensions. Workspace and backup archives
keep the original filename, known MIME type, and bytes separately from the
working raster. Original downloads use the saved original bytes.

The replaceable browser decoder is staged at
`/local-codecs/heif-v1/libheif.mjs`, with its license at the same path prefix.
The staged file is the unmodified CSP-compatible wrapper from the pinned npm
package. Source and licensing are available from [heic-to v1.6.7](https://github.com/hoppergee/heic-to/tree/v1.6.7),
[libheif v1.23.7](https://github.com/strukturag/libheif/releases/tag/v1.23.7),
and [libde265](https://github.com/strukturag/libde265).
