# Approved assets retained

The logo and SVG sticker/frame artwork are the existing repository assets. The
sample photographs were already referenced by components/photo-booth-preview.tsx
in the original application. They are now bundled as local files, keeping sample
mode independent of a third-party image request. Every sample view is labelled.
No new portrait or brand artwork was generated.

| Local asset     | Existing Unsplash source         |
| --------------- | -------------------------------- |
| /samples/01.jpg | photo-1616766098946-e4fabb7d6da0 |
| /samples/02.jpg | photo-1580489944761-15a19d654956 |
| /samples/03.jpg | photo-1500648767791-00dcc994a43e |
| /samples/04.jpg | photo-1534528741775-53994a69daeb |
| /samples/05.jpg | photo-1539571696357-5a69c17a67c6 |
| /samples/06.jpg | photo-1524504388940-b1c1722653e1 |

The request size is 600 × 600 with the same center/face crop as the original demo.
UI screenshots in output/ and the acceptance record show the actual running app,
with sample mode selected. These are application evidence, not real user photos.

The landing and featured template previews in `public/previews` reuse these six
files. Each JPEG comes from the studio’s Fabric export for the corresponding
template, resized for display. Other layouts use the same sample files and their
template geometry in the browser.

| Preview | Built-in template |
| --- | --- |
| `classic.jpg` | Classic strip |
| `collage.jpg` | 3 × 3 Grid |
| `editorial.jpg` | Editorial magazine |
| `events.jpg` | Wedding |
| `film.jpg` | Film Negative Strip |
| `instant.jpg` | Single Instant |
| `korean.jpg` | Life Four-Cuts, regenerated after correcting rounded-slot alignment |
| `social.jpg` | Instagram Story |
