import createLibheif from "./libheif.mjs";

globalThis.onmessage = async ({ data: { buffer, maximum } }) => {
  const libheif = createLibheif();
  const decoder = new libheif.HeifDecoder();
  let images = [];
  let largeCanvas;
  let workingCanvas;
  try {
    images = decoder.decode(buffer);
    const primary = images.find((image) => image.is_primary()) ?? images[0];
    if (!primary) throw new Error("No primary still image");
    const width = primary.get_width();
    const height = primary.get_height();
    if (
      width < 1 ||
      height < 1 ||
      width * height > 50_000_000 ||
      Math.max(width, height) > 16_384
    ) {
      globalThis.postMessage({ type: "oversized" });
      return;
    }
    const pixels = new globalThis.ImageData(width, height);
    const decoded = await new Promise((resolve, reject) => {
      primary.display(pixels, (result) =>
        result
          ? resolve(result)
          : reject(new Error("Could not decode the primary image")),
      );
    });
    largeCanvas = new globalThis.OffscreenCanvas(width, height);
    largeCanvas.getContext("2d").putImageData(decoded, 0, 0);
    const factor = Math.min(1, maximum / Math.max(width, height));
    const scaledWidth = Math.max(1, Math.round(width * factor));
    const scaledHeight = Math.max(1, Math.round(height * factor));
    workingCanvas = new globalThis.OffscreenCanvas(scaledWidth, scaledHeight);
    const context = workingCanvas.getContext("2d", { alpha: false });
    context.imageSmoothingQuality = "high";
    context.drawImage(largeCanvas, 0, 0, scaledWidth, scaledHeight);
    const blob = await workingCanvas.convertToBlob({
      type: "image/jpeg",
      quality: 0.94,
    });
    globalThis.postMessage({
      type: "decoded",
      blob,
      width: scaledWidth,
      height: scaledHeight,
    });
  } catch {
    globalThis.postMessage({ type: "failed" });
  } finally {
    images.forEach((image) => image.free());
    if (decoder.decoder) libheif.heif_context_free(decoder.decoder);
    if (largeCanvas) largeCanvas.width = 0;
    if (workingCanvas) workingCanvas.width = 0;
  }
};
