import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFile } from "node:fs/promises";
import { strFromU8, unzipSync, zipSync } from "fflate";
import { FILTER_PRESETS } from "../../engine/filters/presets";

async function openEditor(page: Page) {
  await page.goto("/studio");
  await page.getByRole("button", { name: "Try demo", exact: true }).last().click();
  await page.getByLabel("Countdown", { exact: true }).selectOption("0");
  for (let count = 1; count <= 4; count++) {
    await page.getByRole("button", { name: "Take Photo", exact: true }).click();
    await expect(page.locator(".photo-tray img")).toHaveCount(count);
  }
  await edit(page);
}

async function edit(page: Page) {
  await page.getByRole("button", { name: "Edit photo strip", exact: true }).click();
  await expect(page.locator(".canvas-wrap")).toHaveAttribute("aria-busy", "false");
}

async function showBackgroundTool(page: Page) {
  await page.getByRole("group", { name: "Editor tools" }).getByRole("button", { name: "Background", exact: true }).click();
}

async function backup(page: Page) {
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: "Session actions", exact: true }).click();
  await page.getByRole("menuitem", { name: "Backup (.zip)", exact: true }).click();
  return unzipSync(await readFile((await (await pending).path())!));
}

async function downloadStrip(page: Page) {
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download Strip", exact: true }).click();
  const download = await pending;
  const path = await download.path();
  if (!path) throw new Error("Missing strip download");
  const bytes = await readFile(path);
  await download.delete();
  return bytes;
}

test("uses a real person mask, retains the original in a project, and segments again offline", async ({ page, context }, testInfo) => {
  test.setTimeout(90_000);
  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));
  await openEditor(page);
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  expect(requests.some((url) => url.includes("/local-vision/"))).toBe(false);
  const before = await downloadStrip(page);
  await showBackgroundTool(page);
  await page.getByRole("button", { name: "Remove background", exact: true }).click();
  await page.screenshot({ path: testInfo.outputPath("before.png") });
  const inferenceStarted = performance.now();
  await page.getByRole("button", { name: "Apply background", exact: true }).click();
  const status = page.locator(".editor-tools [role=status]").last();
  await expect(status).toHaveText("Background applied.", { timeout: 25_000 });
  const coldMs = Math.round(performance.now() - inferenceStarted);
  expect(requests.some((url) => url.endsWith("selfie_segmenter.tflite"))).toBe(true);
  expect(requests.filter((url) => url.startsWith("https:") && new URL(url).origin !== new URL(page.url()).origin)).toEqual([]);
  await expect(page.locator(".canvas-wrap")).toHaveAttribute("aria-busy", "false");
  await page.screenshot({ path: testInfo.outputPath("after.png") });
  const after = await downloadStrip(page);
  expect(after.subarray(0, 8)).toEqual(before.subarray(0, 8));
  expect(after.equals(before)).toBe(false);
  const files = await backup(page);
  const first = JSON.parse(strFromU8(files["project.json"])).photos[0];
  expect(first.segmentation.modelVersion).toBe("mediapipe-selfie-float16-v1");
  expect(first.src).not.toEqual(first.segmentation.originalSrc);
  expect(first.segmentation.maskAssetId).not.toEqual(first.segmentation.originalSrc);
  const alphaCoverage = await page.evaluate(async (mask) => {
    const image = new Image();
    image.src = `data:image/png;base64,${mask}`;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.width;
    canvas.height = image.height;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(image, 0, 0);
    const rgba = ctx.getImageData(0, 0, image.width, image.height).data;
    let visible = 0;
    let clear = 0;
    for (let index = 3; index < rgba.length; index += 4) {
      if (rgba[index] >= 230) visible++;
      if (rgba[index] <= 25) clear++;
    }
    return { foreground: visible / (image.width * image.height), background: clear / (image.width * image.height) };
  }, Buffer.from(files[first.segmentation.maskAssetId]).toString("base64"));
  expect(alphaCoverage.foreground).toBeGreaterThan(0.15);
  expect(alphaCoverage.background).toBeGreaterThan(0.08);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(page.getByRole("button", { name: "Restore original", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  await expect(page.getByRole("button", { name: "Restore original", exact: true })).toBeVisible();
  await expect(page.getByText("Draft saved on this device.")).toBeVisible();
  await context.setOffline(true);
  try {
    await page.reload();
    await page.getByRole("button", { name: "Resume draft", exact: true }).click();
    await showBackgroundTool(page);
    await page.getByRole("button", { name: "Remove background", exact: true }).click();
    await page.getByRole("combobox", { name: "Photo to edit" }).click();
    await page.getByRole("option", { name: "Photo 2", exact: true }).click();
    const warmStarted = performance.now();
    await page.getByRole("button", { name: "Apply background", exact: true }).click();
    await expect(status).toHaveText("Background applied.", { timeout: 25_000 });
    await testInfo.attach("inference-times.json", {
      body: JSON.stringify({ coldMs, cachedOfflineMs: Math.round(performance.now() - warmStarted) }),
      contentType: "application/json",
    });
  } finally {
    await context.setOffline(false);
  }
});

test("imports HEIF originals, honors rotation, and reuses the decoder offline", async ({ page, context, browserName }, testInfo) => {
  const decoderRequests: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/local-codecs/heif-v1/")) decoderRequests.push(request.url());
  });
  await page.goto("/polaroid-maker");
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  const original = await readFile("tests/fixtures/landscape.heic");
  const picker = page.locator('input[type="file"]').first();
  const started = performance.now();
  await picker.setInputFiles({
    name: "test-landscape.heif",
    mimeType: "application/octet-stream",
    buffer: original,
  });
  const thumb = page.locator(".photo-tray img").first();
  await expect(thumb).toBeVisible();
  await expect.poll(() => thumb.evaluate((image: HTMLImageElement) => [image.naturalWidth, image.naturalHeight])).toEqual([180, 120]);
  const coldImportMs = Math.round(performance.now() - started);
  if (browserName === "chromium") expect(decoderRequests.some((url) => url.endsWith("/libheif.mjs"))).toBe(true);
  const colors = await thumb.evaluate((image: HTMLImageElement) => {
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext("2d")!;
    context.drawImage(image, 0, 0);
    return [Array.from(context.getImageData(30, 60, 1, 1).data), Array.from(context.getImageData(140, 85, 1, 1).data)];
  });
  expect(colors[0][0]).toBeGreaterThan(180);
  expect(colors[1][2]).toBeGreaterThan(125);
  const rotated = await readFile("tests/fixtures/rotated.heic");
  await context.setOffline(true);
  await page.getByRole("button", { name: "Replace photo 1", exact: true }).click();
  const warmStarted = performance.now();
  try {
    await picker.setInputFiles({ name: "rotated.heic", mimeType: "image/heic", buffer: rotated });
    await expect.poll(() => thumb.evaluate((image: HTMLImageElement) => [image.naturalWidth, image.naturalHeight])).toEqual([120, 180]);
  } finally {
    await context.setOffline(false);
  }
  await testInfo.attach("heif-transport.json", {
    body: JSON.stringify({ coldImportMs, offlineReplacementMs: Math.round(performance.now() - warmStarted), workerRequests: decoderRequests.length }),
    contentType: "application/json",
  });
  await edit(page);
  await page.screenshot({ path: testInfo.outputPath("heif-editor.png") });
  const zip = await backup(page);
  const files = JSON.parse(strFromU8(zip["manifest.json"])).assetFiles;
  const entry = files.find((item: { originalName?: string }) => item.originalName === "rotated.heic");
  expect(entry.originalMimeType).toBe("image/heic");
  expect(Buffer.from(zip[entry.originalPath])).toEqual(rotated);
  await page.getByRole("button", { name: "Export", exact: true }).click();
  await page.getByRole("tab", { name: "Project", exact: true }).click();
  const pendingOriginals = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download original photos (.zip)", exact: true }).click();
  const originals = unzipSync(await readFile((await (await pendingOriginals).path())!));
  expect(Object.values(originals).map((bytes) => Buffer.from(bytes))).toContainEqual(rotated);
  await page.keyboard.press("Escape");
  await page.locator(".session-nav").getByRole("button", { name: /Gallery/ }).click();
  const fileChooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Import project backup", exact: true }).click();
  await (await fileChooser).setFiles({
    name: "heif-round-trip.photobooth.zip",
    mimeType: "application/zip",
    buffer: Buffer.from(zipSync(zip)),
  });
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page.getByText("Project imported and saved on this device.")).toBeVisible();
  const reopened = await backup(page);
  expect(Object.values(reopened).map((bytes) => Buffer.from(bytes))).toContainEqual(rotated);
});

test("rejects a corrupt HEIF and still accepts a valid photo afterward", async ({ page }) => {
  await page.goto("/polaroid-maker");
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  const input = page.locator('input[type="file"]').first();
  await input.setInputFiles({ name: "corrupt.heic", mimeType: "image/heic", buffer: Buffer.from("invalid") });
  await expect(page.getByText("corrupt.heic: Invalid HEIC or HEIF container.")).toBeVisible();
  await expect(page.locator(".photo-tray img")).toHaveCount(0);
  await input.setInputFiles("tests/fixtures/landscape.heic");
  await expect(page.locator(".photo-tray img")).toHaveCount(1);
});

test("cancels a pending HEIF import and allows a retry", async ({ page }) => {
  await page.addInitScript(() => {
    window.createImageBitmap = new Proxy(window.createImageBitmap, {
      async apply(decode, receiver, args) {
        if (args[0] instanceof File && args[0].name === "slow.heic") {
          await new Promise((resolve) => setTimeout(resolve, 1600));
        }
        return Reflect.apply(decode, receiver, args);
      },
    });
  });
  await page.goto("/polaroid-maker");
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  const input = page.locator('input[type="file"]').first();
  const photo = await readFile("tests/fixtures/landscape.heic");
  await input.setInputFiles({ name: "slow.heic", mimeType: "image/heic", buffer: photo });
  await expect(page.getByRole("status").filter({ hasText: "Preparing photo 1 of 1…" })).toBeVisible();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page.getByText("Preparing photo 1 of 1…")).toHaveCount(0);
  await expect(page.locator(".photo-tray img")).toHaveCount(0);
  await input.setInputFiles({ name: "retry.heic", mimeType: "image/heic", buffer: photo });
  await expect(page.locator(".photo-tray img")).toHaveCount(1);
});

test("edits a custom color with keyboard input and one undo step", async ({ page }, testInfo) => {
  await openEditor(page);
  await showBackgroundTool(page);
  await page.getByRole("button", { name: "Custom background color", exact: true }).click();
  const field = page.getByRole("textbox", { name: "HEX · RGB · HSL", exact: true });
  await field.fill("invalid");
  await expect(field).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByRole("button", { name: "Apply color", exact: true })).toBeDisabled();
  await field.fill("#9461d9");
  await page.screenshot({ path: testInfo.outputPath("color-picker.png") });
  await field.press("Enter");
  await expect(field).toHaveCount(0);
  let files = await backup(page);
  expect(JSON.parse(strFromU8(files["project.json"])).background.color.toLowerCase()).toBe("#9461d9");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  files = await backup(page);
  expect(JSON.parse(strFromU8(files["project.json"])).background.color.toLowerCase()).not.toBe("#9461d9");
});

test.describe("mobile editor", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test("operates the color picker inside the touch inspector", async ({ page }, testInfo) => {
    await openEditor(page);
    await showBackgroundTool(page);
    await page.getByRole("button", { name: "Custom background color", exact: true }).tap();
    const picker = page.getByRole("dialog", { name: "Custom background color", exact: true });
    await expect(picker).toBeVisible();
    const field = picker.getByRole("textbox", { name: "HEX · RGB · HSL", exact: true });
    await picker.getByRole("button", { name: "#dbeafe", exact: true }).tap();
    await expect(field).toHaveValue("#DBEAFE");
    const scan = await new AxeBuilder({ page })
      .include("[data-radix-popper-content-wrapper]")
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(scan.violations).toEqual([]);
    await page.screenshot({ path: testInfo.outputPath("mobile-color-picker.png") });
    await picker.getByRole("button", { name: "Apply color", exact: true }).tap();
    await expect(picker).toHaveCount(0);
    await page.getByRole("dialog").getByRole("button", { name: "Close", exact: true }).tap();
    const files = await backup(page);
    expect(JSON.parse(strFromU8(files["project.json"])).background.color.toLowerCase()).toBe("#dbeafe");
  });
});

test("matches editor and still export across the 23 filter presets", async ({ page, browserName }, testInfo) => {
  test.skip(browserName !== "chromium", "Chromium is the reference browser for the pixel tolerance.");
  test.setTimeout(120_000);
  await openEditor(page);
  await page.getByRole("group", { name: "Editor tools" }).getByRole("button", { name: "Filters", exact: true }).click();
  const metrics: Record<string, number> = {};
  const samples: Record<string, number[]> = {};
  for (const preset of FILTER_PRESETS) {
    const picker = page.locator(".editor-filter-grid").getByRole("button", { name: preset.name, exact: true });
    await picker.click();
    await expect(picker).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator(".canvas-wrap")).toHaveAttribute("aria-busy", "false");
    const png = (await downloadStrip(page)).toString("base64");
    const result = await page.evaluate(async (file) => {
      const preview = document.querySelector<HTMLCanvasElement>(".lower-canvas")!;
      const image = new Image();
      image.src = `data:image/png;base64,${file}`;
      await image.decode();
      const output = document.createElement("canvas");
      output.width = image.width;
      output.height = image.height;
      output.getContext("2d")!.drawImage(image, 0, 0);
      function mean(canvas: HTMLCanvasElement, centerX: number, centerY: number) {
        const halfWidth = Math.max(2, Math.round(canvas.width * 0.025));
        const halfHeight = Math.max(2, Math.round(canvas.height * 0.0075));
        const pixels = canvas.getContext("2d")!.getImageData(
          Math.round(canvas.width * centerX) - halfWidth,
          Math.round(canvas.height * centerY) - halfHeight,
          halfWidth * 2, halfHeight * 2,
        ).data;
        return [0, 1, 2].map((channel) => {
          let sum = 0;
          for (let index = channel; index < pixels.length; index += 4) sum += pixels[index];
          return sum / (pixels.length / 4);
        });
      }
      const regions = [[0.5, 0.125], [0.37, 0.19], [0.64, 0.105]];
      const previewColors = regions.flatMap(([x, y]) => mean(preview, x, y));
      const colors = regions.flatMap(([x, y]) => mean(output, x, y));
      return { difference: Math.max(...colors.map((value, index) => Math.abs(value - previewColors[index]))), colors };
    }, png);
    metrics[preset.id] = Number(result.difference.toFixed(2));
    samples[preset.id] = result.colors;
    expect(result.difference, preset.id).toBeLessThan(18);
  }
  expect(Math.max(...samples.original.map((value, index) => Math.abs(value - samples.bw[index])))).toBeGreaterThan(12);
  await testInfo.attach("filter-differences.json", { body: JSON.stringify(metrics), contentType: "application/json" });
});
