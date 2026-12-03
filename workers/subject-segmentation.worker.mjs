import { FilesetResolver, ImageSegmenter } from "./vision_bundle.mjs";

let model;
const fetchLocal = globalThis.fetch.bind(globalThis);
// The vendor runtime contains a telemetry client. This worker only reads local assets.
globalThis.fetch = (input, options) => {
  const url = new globalThis.URL(
    input instanceof globalThis.Request ? input.url : input,
    globalThis.location.href,
  );
  const method =
    options?.method ??
    (input instanceof globalThis.Request ? input.method : "GET");
  if (
    url.origin !== globalThis.location.origin ||
    method.toUpperCase() !== "GET"
  ) {
    return Promise.reject(
      new TypeError("Person segmentation only reads same-origin assets"),
    );
  }
  return fetchLocal(input, options);
};

function report(stage) {
  globalThis.postMessage({ type: "stage", stage });
}

async function createPersonModel() {
  report("loading-model");
  const response = await globalThis.fetch(
    new globalThis.URL("selfie_segmenter.tflite", import.meta.url),
  );
  if (!response.ok)
    throw new Error("Could not load the person segmentation model");
  const modelAssetBuffer = new Uint8Array(await response.arrayBuffer());
  report("initializing");
  const assetPath = new globalThis.URL(".", import.meta.url).href.slice(0, -1);
  const runtime = await FilesetResolver.forVisionTasks(assetPath, true);
  return ImageSegmenter.createFromOptions(runtime, {
    baseOptions: { modelAssetBuffer, delegate: "CPU" },
    runningMode: "IMAGE",
    outputConfidenceMasks: true,
    outputCategoryMask: false,
  });
}

function readPersonMask(segmenter, image) {
  let result;
  segmenter.segment(image, ({ confidenceMasks }) => {
    const mask =
      confidenceMasks?.length === 1 ? confidenceMasks[0] : confidenceMasks?.[1];
    if (!mask) throw new Error("Model returned no person confidence channel");
    const values = mask.getAsFloat32Array();
    const alpha = new Uint8ClampedArray(values.length);
    let foreground = 0;
    for (let index = 0; index < values.length; index++) {
      const confidence = values[index];
      if (confidence >= 0.5) foreground++;
      const strength = Math.max(0, Math.min(1, (confidence - 0.1) / 0.8));
      alpha[index] = Math.round(255 * strength * strength * (3 - 2 * strength));
    }
    if (foreground >= values.length * 0.002) {
      result = { width: mask.width, height: mask.height, alpha };
    }
  });
  return result;
}

globalThis.onmessage = async ({ data }) => {
  try {
    model ??= await createPersonModel();
    report("processing");
    const mask = readPersonMask(model, data);
    if (mask)
      globalThis.postMessage({ type: "mask", ...mask }, [mask.alpha.buffer]);
    else globalThis.postMessage({ type: "no-person" });
  } catch (error) {
    model?.close();
    model = undefined;
    globalThis.postMessage({
      type: "error",
      message: error instanceof Error ? error.message : String(error),
    });
  }
};
