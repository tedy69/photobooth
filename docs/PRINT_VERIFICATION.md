# Print verification

The preview and jsPDF generation share paper, placement, and crop-mark
geometry. ISO paper sizes use 148 × 210 mm for A5 and 210 × 297 mm for A4.
The geometry also covers 2 × 6, 4 × 6, 5 × 7, and 6 × 8 in paper.

One classic strip fills a 2 × 6 in page with crop marks off. At 600 × 1,800
pixels the effective resolution is 300 PPI. The preview reports effective
PPI from the raster dimensions divided by each copy's actual printed size.
Large sheets can show a lower value when the render reaches the app's
pixel limits. Printer DPI is a separate hardware setting. Browser-encoded
PNG and JPEG retain the browser's density metadata.

## PDF checks

Poppler `pdfinfo -box` verified these MediaBoxes on generated files.

| Paper | MediaBox in points |
| --- | ---: |
| 2 × 6 in | 144 × 432 |
| 4 × 6 in | 288 × 432 |
| 5 × 7 in | 360 × 504 |
| 6 × 8 in | 432 × 576 |
| A5 | 419.53 × 595.28 |
| A4 | 595.28 × 841.89 |

The generated PDF streams also show a 144 × 432 pt image placed at (0, 0) in
the 2 × 6 PDF, and four image placements with 32 crop-mark line segments
inside the MediaBox in the marked A4 PDF. The combined samples and A4 preview
are saved locally in `output/p0/print/`.

ImageMagick inspected the browser-encoded classic-strip PNG and JPEG.
Both files are 600 × 1,800 pixels and ImageMagick reported undefined density
units. Print dimensions should be taken from the PDF.

## Physical print pass

The configured Epson L3550 reported offline during this implementation.
Physical measurement is pending.

1. Export a 2 × 6 in classic strip and confirm the preview shows a full
   page placement.
2. Open the PDF in a viewer and print using Actual Size or 100% scale. In
   the driver, turn off automatic resizing and borderless enlargement.
3. Measure the page and a printed reference against the PDF geometry.
   Record printer, driver, selected paper, scale, and measured dimensions.
4. Repeat with four copies and crop marks on a larger sheet. Check that
   marks and copies remain inside the printable area for that driver.
