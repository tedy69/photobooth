export const personModelVersion = "mediapipe-selfie-float16-v1";
export type SegmentationStage = "loading-model" | "initializing" | "processing";

type PersonMask = {
  width: number;
  height: number;
  alpha: Uint8ClampedArray<ArrayBuffer>;
};
type SegmenterMessage =
  | { type: "stage"; stage: SegmentationStage }
  | ({ type: "mask" } & PersonMask)
  | { type: "error"; message: string }
  | { type: "no-person" };

export class SegmentationError extends Error {
  constructor(
    readonly reason: "unsupported" | "no-person" | "processing",
    message?: string,
  ) {
    super(message ?? reason);
  }
}

export class PersonSegmenter {
  private worker?: Worker;
  private cancel?: () => void;

  dispose() {
    this.cancel?.();
    this.worker?.terminate();
    this.worker = undefined;
  }

  async segment(
    image: ImageData,
    signal: AbortSignal,
    report: (stage: SegmentationStage) => void,
  ): Promise<PersonMask> {
    signal.throwIfAborted();
    if (
      typeof Worker === "undefined" ||
      typeof OffscreenCanvas === "undefined" ||
      typeof WebAssembly === "undefined"
    )
      throw new SegmentationError("unsupported");
    this.cancel?.();
    const worker = (this.worker ??= new Worker(
      "/local-vision/v1/subject-segmentation.worker.mjs",
      { type: "module", name: "photobooth-person-segmentation" },
    ));
    return new Promise((resolve, reject) => {
      const cleanup = () => {
        clearTimeout(timeout);
        signal.removeEventListener("abort", abort);
        worker.onmessage = worker.onerror = worker.onmessageerror = null;
        this.cancel = undefined;
      };
      const fail = (error: unknown) => {
        cleanup();
        worker.terminate();
        this.worker = undefined;
        reject(error);
      };
      const abort = () => fail(new DOMException("Cancelled", "AbortError"));
      const timeout = setTimeout(
        () =>
          fail(
            new SegmentationError(
              "processing",
              "Person segmentation timed out",
            ),
          ),
        90_000,
      );
      this.cancel = abort;
      signal.addEventListener("abort", abort, { once: true });
      worker.onerror = (event) =>
        fail(new SegmentationError("processing", event.message));
      worker.onmessageerror = () =>
        fail(
          new SegmentationError(
            "processing",
            "Could not read the segmentation worker response",
          ),
        );
      worker.onmessage = ({ data }: MessageEvent<SegmenterMessage>) => {
        switch (data.type) {
          case "stage":
            report(data.stage);
            break;
          case "mask":
            cleanup();
            resolve(data);
            break;
          case "no-person":
            cleanup();
            reject(new SegmentationError("no-person"));
            break;
          case "error":
            fail(new SegmentationError("processing", data.message));
            break;
        }
      };
      try {
        worker.postMessage(image, [image.data.buffer]);
      } catch (error) {
        fail(error);
      }
    });
  }
}
