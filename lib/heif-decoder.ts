type DecodedHeif = { blob: Blob; width: number; height: number };
type DecodeMessage =
  | ({ type: "decoded" } & DecodedHeif)
  | { type: "oversized" | "failed" };

export async function decodeHeifInWorker(
  photo: File,
  maximum: number,
  signal?: AbortSignal,
): Promise<DecodedHeif> {
  signal?.throwIfAborted();
  if (typeof Worker === "undefined" || typeof OffscreenCanvas === "undefined") {
    throw new Error("Local HEIC decoding is unavailable in this browser.");
  }
  const buffer = await photo.arrayBuffer();
  signal?.throwIfAborted();
  const worker = new Worker("/local-codecs/heif-v1/heif.worker.mjs", {
    type: "module",
    name: "photobooth-heif-decoder",
  });
  return new Promise((resolve, reject) => {
    const close = () => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", cancel);
      worker.terminate();
    };
    const fail = (error: unknown) => {
      close();
      reject(error);
    };
    const cancel = () =>
      fail(signal?.reason ?? new DOMException("Cancelled", "AbortError"));
    const timer = setTimeout(
      () => fail(new Error("HEIC decoding timed out.")),
      45_000,
    );
    const invalid = () =>
      fail(new Error("This HEIC or HEIF image could not be decoded."));
    signal?.addEventListener("abort", cancel, { once: true });
    worker.onerror = worker.onmessageerror = invalid;
    worker.onmessage = ({ data }: MessageEvent<DecodeMessage>) => {
      if (data.type === "decoded") {
        close();
        resolve(data);
      } else if (data.type === "oversized") {
        fail(
          new Error("HEIC image dimensions exceed the local decoding limit."),
        );
      } else invalid();
    };
    try {
      worker.postMessage({ buffer, maximum }, [buffer]);
    } catch (error) {
      fail(error);
    }
  });
}
