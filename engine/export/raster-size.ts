export function exportRasterSize(width: number, height: number, requestedScale: number) {
  const maximum = Math.min(2, 4096 / Math.max(width, height), Math.sqrt(12_000_000 / (width * height)));
  const scale = Math.min(maximum, Math.max(0.25, requestedScale));
  return { scale, width: Math.floor(width * scale), height: Math.floor(height * scale) };
}
