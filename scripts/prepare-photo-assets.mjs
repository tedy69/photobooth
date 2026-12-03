import { copyFile, mkdir } from "node:fs/promises";
import { fileURLToPath, URL } from "node:url";

const output = new URL("../public/local-vision/v1/", import.meta.url);
const heifOutput = new URL("../public/local-codecs/heif-v1/", import.meta.url);
const heifPackage = new URL("../../", import.meta.resolve("heic-to/csp"));
const runtime = [
  "vision_bundle.mjs",
  "vision_wasm_module_internal.js",
  "vision_wasm_module_internal.wasm",
];
await Promise.all(
  [output, heifOutput].map((path) => mkdir(path, { recursive: true })),
);
await Promise.all([
  ...runtime.map((name) =>
    copyFile(
      fileURLToPath(
        import.meta.resolve(
          name === "vision_bundle.mjs"
            ? "@mediapipe/tasks-vision"
            : `@mediapipe/tasks-vision/${name}`,
        ),
      ),
      new URL(name, output),
    ),
  ),
  copyFile(
    new URL("../workers/subject-segmentation.worker.mjs", import.meta.url),
    new URL("subject-segmentation.worker.mjs", output),
  ),
  copyFile(
    new URL("../models/mediapipe/selfie_segmenter.tflite", import.meta.url),
    new URL("selfie_segmenter.tflite", output),
  ),
  copyFile(
    new URL("../models/mediapipe/LICENSE", import.meta.url),
    new URL("LICENSE", output),
  ),
  copyFile(
    new URL("src/lib/libheif-without-unsafe-eval.js", heifPackage),
    new URL("libheif.mjs", heifOutput),
  ),
  copyFile(new URL("LICENSE", heifPackage), new URL("LICENSE", heifOutput)),
  copyFile(
    new URL("../workers/heif.worker.mjs", import.meta.url),
    new URL("heif.worker.mjs", heifOutput),
  ),
]);
