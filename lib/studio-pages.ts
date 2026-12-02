export const STUDIO_ORIGIN = "https://photobooth.tedyfazrin.com";

export const studioPages = {
  "korean-photobooth": {
    templateId: "korean-life4cut",
    title: "Korean four-cut photobooth",
    intro:
      "Take four portraits, arrange them on a Korean-style strip, and add your own caption.",
    instructions:
      "Use the countdown for time between poses. Retake a single frame before editing, then save the strip as an image or make a 2 × 6 in PDF from the print options.",
  },
  "polaroid-maker": {
    templateId: "polaroid-single",
    title: "Instant-photo frame maker",
    intro:
      "Turn a photo from your camera or phone into an instant-print-style portrait.",
    instructions:
      "Import one photo or take a new one. In the editor, adjust the crop and add a short footer caption before downloading the image.",
  },
  "photo-collage-maker": {
    templateId: "grid-3x3",
    title: "Nine-photo collage maker",
    intro:
      "Arrange up to nine photos in a square grid that you can edit and download.",
    instructions:
      "Import photos together to fill the grid. Use the arrow buttons below your photos to change their order, or choose a smaller grid if you have fewer pictures.",
  },
} as const;
