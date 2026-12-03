import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { mkdir, readFile } from "node:fs/promises";
import { publicCopy } from "../../lib/translations/public";
import { isStudioLocale } from "../../lib/translations/locale";
const STUDIO = "/studio";
const localeNames: Record<string, string> = {
  en: "English",
  es: "Español",
  fr: "Français",
  de: "Deutsch",
  ja: "日本語",
  zh: "中文",
  id: "Bahasa Indonesia",
  ko: "한국어",
};

async function chooseLanguage(page: Page, locale: string) {
  const current = await page.locator("html").getAttribute("lang");
  const name = publicCopy[isStudioLocale(current) ? current : "en"].language;
  await page.getByRole("button", { name, exact: true }).click();
  await page
    .getByRole("option", { name: localeNames[locale], exact: true })
    .click();
  await expect(page.locator("html")).toHaveAttribute("lang", locale);
  if (isStudioLocale(locale)) {
    await expect(page.getByRole("dialog", { name: publicCopy[locale].language })).toHaveCount(0);
  }
  await expect(page.getByRole("dialog", { name })).toHaveCount(0);
}

async function chooseTheme(page: Page, theme: "Light" | "Dark") {
  const current = await page.locator("html").getAttribute("lang");
  const copy = publicCopy[isStudioLocale(current) ? current : "en"];
  await page.getByRole("button", { name: copy.theme, exact: true }).click();
  await page.getByRole("menuitem", { name: theme === "Light" ? copy.light : copy.dark, exact: true }).click();
}

async function editorTool(page: Page, name: string) {
  await page
    .getByRole("group", { name: "Editor tools" })
    .getByRole("button", { name, exact: true })
    .click();
}

async function openLayoutPicker(page: Page) {
  await page.getByRole("button", { name: /^Choose layout:/i }).click();
}

async function sessionAction(page: Page, name: string) {
  await page
    .getByRole("button", { name: "Session actions", exact: true })
    .click();
  await page.getByRole("menuitem", { name, exact: true }).click();
}

async function galleryAction(page: Page, name: string) {
  await page
    .locator(".gallery-grid article")
    .first()
    .getByRole("button", { name: "Photo actions" })
    .click();
  await page.getByRole("menuitem", { name, exact: true }).click();
}

async function openExport(page: Page) {
  await page.getByRole("button", { name: "Export", exact: true }).click();
  await expect(
    page.getByRole("dialog", { name: "Export your print" }),
  ).toBeVisible();
}

async function chooseOption(page: Page, label: string, value: string) {
  await page.getByRole("combobox", { name: label, exact: true }).click();
  await page.getByRole("option", { name: value, exact: true }).click();
}

const layouts = [
  { name: "Classic strip", count: 4, width: 600, height: 1800 },
  { name: "Triple strip", count: 3, width: 600, height: 1350 },
  { name: "2 × 3 grid", count: 6, width: 1200, height: 1800 },
  { name: "Square grid", count: 4, width: 1200, height: 1200 },
  { name: "Single photo", count: 1, width: 1200, height: 1800 },
];
async function fillStrip(page: Page, count = 4) {
  await page
    .getByRole("button", { name: "Try demo", exact: true })
    .last()
    .click();
  await page.getByLabel("Countdown", { exact: true }).selectOption("0");
  for (let i = 0; i < count; i++) {
    await page.getByRole("button", { name: "Take Photo", exact: true }).click();
    await expect(page.locator(".photo-tray img")).toHaveCount(i + 1);
  }
  await page
    .getByRole("button", { name: "Edit photo strip", exact: true })
    .click();
  await expect(page.locator(".canvas-wrap")).toHaveAttribute(
    "aria-busy",
    "false",
  );
}
async function galleryImageSource(page: Page) {
  await page
    .locator(".session-nav")
    .getByRole("button", { name: /Gallery/ })
    .click();
  await page
    .locator(".gallery-grid article")
    .first()
    .getByRole("button", { name: "View", exact: true })
    .click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.locator("img")).toBeVisible();
  const pending = page.waitForEvent("download");
  await dialog.getByRole("button", { name: "Download", exact: true }).click();
  const download = await pending;
  const path = await download.path();
  if (!path) throw new Error("Missing gallery download");
  const bytes = await readFile(path);
  await download.delete();
  return `data:image/png;base64,${bytes.toString("base64")}`;
}
async function noOverflow(page: Page) {
  await expect
    .poll(
      async () =>
        page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
      {
        message: `Horizontal overflow on ${page.url()} at ${page.viewportSize()?.width}px`,
      },
    )
    .toBeLessThanOrEqual(0);
}
test("every layout exports all intended samples at fixed print dimensions", async ({
  page,
}) => {
  for (const layout of layouts) {
    await page.goto(STUDIO);
    if (layout !== layouts[0]) {
      await page.getByRole("button", { name: "Discard saved draft" }).click();
    }
    await openLayoutPicker(page);
    await page
      .getByRole("button", {
        name: new RegExp(`^${layout.name}`, "i"),
      })
      .click();
    await fillStrip(page, layout.count);
    await page
      .getByRole("button", { name: "Save to Gallery", exact: true })
      .click();
    await expect(page.locator(".feedback[role=status]")).toContainText("saved");
    const saved = await galleryImageSource(page);
    const pixels = await page.evaluate(
      async ({ width, height, count, saved }) => {
        const image = new Image();
        image.src = saved;
        await image.decode();
        const canvas = document.createElement("canvas");
        canvas.width = image.width;
        canvas.height = image.height;
        const ctx = canvas.getContext("2d")!;
        ctx.drawImage(image, 0, 0);
        const margin = Math.round(width * 0.045),
          gap = Math.round(width * 0.025),
          footer = Math.round(width * 0.12),
          columns = count === 6 || (count === 4 && width === 1200) ? 2 : 1,
          rows = Math.ceil(count / columns),
          slotWidth = (width - margin * 2 - gap * (columns - 1)) / columns,
          slotHeight = (height - margin * 2 - footer - gap * (rows - 1)) / rows;
        let matches = 0;
        for (let i = 0; i < count; i++) {
          const source = new Image();
          source.src = `/samples/0${i + 1}.jpg`;
          await source.decode();
          const srcCanvas = document.createElement("canvas");
          srcCanvas.width = source.width;
          srcCanvas.height = source.height;
          const srcCtx = srcCanvas.getContext("2d")!;
          srcCtx.drawImage(source, 0, 0);
          const mean = (pixels: Uint8ClampedArray) =>
            [0, 1, 2].map((channel) => {
              let sum = 0;
              for (let pixel = channel; pixel < pixels.length; pixel += 4)
                sum += pixels[pixel];
              return sum / (pixels.length / 4);
            });
          const expected = mean(
            srcCtx.getImageData(
              Math.floor(source.width / 2) - 2,
              Math.floor(source.height / 2) - 2,
              5,
              5,
            ).data,
          );
          const actual = mean(
            ctx.getImageData(
              Math.floor(
                margin + (i % columns) * (slotWidth + gap) + slotWidth / 2,
              ) - 2,
              Math.floor(
                margin +
                  Math.floor(i / columns) * (slotHeight + gap) +
                  slotHeight / 2,
              ) - 2,
              5,
              5,
            ).data,
          );
          if (
            Array.from(actual)
              .slice(0, 3)
              .every((value, j) => Math.abs(value - expected[j]) < 20)
          )
            matches++;
        }
        return { width: image.width, height: image.height, matches };
      },
      { ...layout, saved },
    );
    expect(pixels).toEqual({
      width: layout.width,
      height: layout.height,
      matches: layout.count,
    });
    await page.keyboard.press("Escape");
    await page
      .locator(".session-nav")
      .getByRole("button", { name: "Photo studio", exact: true })
      .click();
    await openExport(page);
    await chooseOption(page, "File format", "JPEG");
    const download = page.waitForEvent("download");
    await page
      .getByRole("button", { name: "Download Strip", exact: true })
      .click();
    expect((await download).suggestedFilename()).toMatch(/\.jpg$/);
  }
});
test("all backgrounds, frames, stickers, search and accessible transformations work", async ({
  page,
}) => {
  await page.goto(STUDIO);
  await fillStrip(page);
  await editorTool(page, "Background");
  const backgrounds = [
    "White",
    "Soft Pink",
    "Soft Blue",
    "Soft Yellow",
    "Soft Green",
    "Soft Purple",
    "Sunset",
    "Ocean",
    "Rainbow",
    "Cosmic",
    "Polka Dots",
    "Stripes",
  ];
  for (const name of backgrounds) {
    await page
      .locator(".background-options")
      .getByRole("button", { name, exact: true })
      .click();
    await expect(page.locator(".canvas-wrap")).toHaveAttribute(
      "aria-busy",
      "false",
    );
  }
  await editorTool(page, "Frame");
  for (const name of ["None", "Polaroid", "Vintage", "Gold Frame"]) {
    await page
      .locator(".frame-options")
      .getByRole("button", { name, exact: true })
      .click();
    await expect(page.locator(".canvas-wrap")).toHaveAttribute(
      "aria-busy",
      "false",
    );
  }
  await editorTool(page, "Stickers");
  const stickerButtons = page.locator(".sticker-options button");
  expect(await stickerButtons.count()).toBeGreaterThanOrEqual(30);
  const stickerCount = await stickerButtons.count();
  for (const button of await stickerButtons.all()) {
    await button.click();
    await expect(page.locator(".canvas-wrap")).toHaveAttribute(
      "aria-busy",
      "false",
    );
  }
  await expect(
    page
      .getByRole("combobox", { name: "Selected sticker", exact: true })
      .locator("option"),
  ).toHaveCount(stickerCount + 1);
  await page
    .getByRole("combobox", { name: "Selected sticker", exact: true })
    .selectOption({ index: 1 });
  await page
    .getByLabel("Horizontal position", { exact: true })
    .press("ArrowRight");
  await page
    .getByLabel("Vertical position", { exact: true })
    .press("ArrowRight");
  await page.getByLabel("Size", { exact: true }).press("ArrowRight");
  await page.getByLabel("Rotation", { exact: true }).press("ArrowRight");
  await expect(page.locator(".canvas-wrap")).toHaveAttribute(
    "aria-busy",
    "false",
  );
  await page
    .getByRole("button", { name: "Remove sticker", exact: true })
    .click();
  await expect(
    page
      .getByRole("combobox", { name: "Selected sticker", exact: true })
      .locator("option"),
  ).toHaveCount(stickerCount);
  await page
    .getByRole("button", { name: "Clear Stickers", exact: true })
    .click();
  await expect(page.locator(".sticker-controls")).toHaveCount(0);
  await page.getByRole("searchbox").fill("no-matching-sticker");
  await expect(page.locator(".sticker-options button")).toHaveCount(0);
  await page.getByRole("searchbox").fill("heart");
  await editorTool(page, "Stickers");
  await page
    .locator(".sticker-options")
    .getByRole("button", { name: "Heart", exact: true })
    .click();
  await expect(page.locator(".canvas-wrap")).toHaveAttribute(
    "aria-busy",
    "false",
  );
  await page.getByLabel("Rotation", { exact: true }).press("End");
  await expect(page.locator(".canvas-wrap")).toHaveAttribute(
    "aria-busy",
    "false",
  );
  await page
    .getByRole("button", { name: "Save to Gallery", exact: true })
    .click();
  await expect(page.locator(".feedback[role=status]")).toContainText("saved");
  const saved = await galleryImageSource(page);
  const exported = await page.evaluate(async (src) => {
    const img = new Image();
    img.src = src;
    await img.decode();
    const c = document.createElement("canvas");
    c.width = img.width;
    c.height = img.height;
    const ctx = c.getContext("2d")!;
    ctx.drawImage(img, 0, 0);
    return {
      border: Array.from(ctx.getImageData(5, 5, 1, 1).data),
      heart: Array.from(ctx.getImageData(300, 900, 1, 1).data),
    };
  }, saved);
  await page.keyboard.press("Escape");
  await page
    .locator(".session-nav")
    .getByRole("button", { name: "Photo studio", exact: true })
    .click();
  expect(exported.border[0]).toBeGreaterThan(180);
  expect(exported.border[1]).toBeGreaterThan(110);
  expect(exported.heart[0]).toBeGreaterThan(exported.heart[1] + 60);
  await mkdir("output", { recursive: true });
  await page.screenshot({ path: "output/desktop-editor.png", fullPage: true });
});
test("capture cancellation, auto strip, individual retake, gallery view/download/delete and reset", async ({
  page,
}) => {
  await page.goto(STUDIO);
  await page
    .getByRole("button", { name: "Try demo", exact: true })
    .first()
    .click();
  await page.getByRole("button", { name: "Photo strip", exact: true }).click();
  await page
    .getByRole("button", { name: "Capture photo strip", exact: true })
    .click();
  await expect(page.locator(".countdown")).toHaveText("3");
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page.locator(".photo-tray img")).toHaveCount(0);
  await page.getByLabel("Countdown", { exact: true }).selectOption("0");
  await page
    .getByRole("button", { name: "Capture photo strip", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Edit photo strip", exact: true }),
  ).toBeVisible({ timeout: 25000 });
  await page.getByRole("button", { name: "Retake 2", exact: true }).click();
  await page.getByRole("button", { name: "Retake", exact: true }).click();
  await expect(page.locator(".photo-tray img")).toHaveCount(4);
  await page
    .getByRole("button", { name: "Edit photo strip", exact: true })
    .click();
  await expect(page.locator(".canvas-wrap")).toHaveAttribute(
    "aria-busy",
    "false",
  );
  await page
    .getByRole("button", { name: "Save to Gallery", exact: true })
    .click();
  await expect(page.locator(".feedback[role=status]")).toContainText("saved");
  await page
    .locator(".session-nav")
    .getByRole("button", { name: /Gallery/ })
    .click();
  await expect(page.locator(".gallery-grid article")).toHaveCount(1);
  await page.getByRole("button", { name: "View", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const download = page.waitForEvent("download");
  await galleryAction(page, "Download");
  expect((await download).suggestedFilename()).toMatch(/\.png$/);
  await galleryAction(page, "Delete");
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page.locator(".gallery-grid article")).toHaveCount(1);
  await galleryAction(page, "Delete");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page.locator(".gallery-grid article")).toHaveCount(0);
  await page
    .locator(".session-nav")
    .getByRole("button", { name: "Photo studio", exact: true })
    .click();
  await sessionAction(page, "New session");
  await page.keyboard.press("Escape");
  await expect(page.locator(".canvas-wrap")).toBeVisible();
  await sessionAction(page, "New session");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page.locator(".photo-tray img")).toHaveCount(0);
});
test("synthetic camera capture has ready frames and stops on navigation", async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== "chromium", "Uses Chromium’s synthetic media device.");
  await page.addInitScript(() => {
    const original = navigator.mediaDevices.getUserMedia.bind(
      navigator.mediaDevices,
    );
    (window as unknown as { testStopped: number }).testStopped = 0;
    navigator.mediaDevices.getUserMedia = async (constraints) => {
      const stream = await original(constraints);
      for (const track of stream.getTracks()) {
        const stop = track.stop.bind(track);
        track.stop = () => {
          (window as unknown as { testStopped: number }).testStopped++;
          stop();
        };
      }
      return stream;
    };
  });
  await page.goto(STUDIO);
  expect(
    await page.evaluate(() => document.querySelector("video")?.srcObject),
  ).toBeNull();
  await page
    .getByRole("button", { name: "Enable camera", exact: true })
    .click();
  await expect(page.locator(".stage-toolbar")).toContainText("Camera ready");
  await page
    .getByRole("button", { name: "Capture settings", exact: true })
    .click();
  await page.getByLabel("Mirror camera and photos", { exact: true }).uncheck();
  expect(
    await page
      .locator("video")
      .evaluate((element) => getComputedStyle(element).transform),
  ).toBe("none");
  await page.getByLabel("Mirror camera and photos", { exact: true }).check();
  expect(
    await page
      .locator("video")
      .evaluate((element) => getComputedStyle(element).transform),
  ).toContain("-1");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Close", exact: true })
    .click();
  await page.getByLabel("Countdown", { exact: true }).selectOption("0");
  await page.getByRole("button", { name: "Take Photo", exact: true }).click();
  await expect(page.locator(".photo-tray img")).toHaveCount(1);
  await page
    .locator(".session-nav")
    .getByRole("button", { name: /Gallery/ })
    .click();
  expect(
    await page.evaluate(
      () => (window as unknown as { testStopped: number }).testStopped,
    ),
  ).toBe(1);
});
test("permission error and recovery never silently become sample mode", async ({
  page,
}) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      throw new DOMException("Denied", "NotAllowedError");
    };
  });
  await page.goto(STUDIO);
  await page
    .getByRole("button", { name: "Enable camera", exact: true })
    .click();
  await expect(page.locator(".camera-empty").getByRole("alert")).toContainText(
    "permission was denied",
  );
  await expect(page.locator(".photo-tray img")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Take Photo", exact: true }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Retry", exact: true }).click();
  await expect(page.locator(".camera-empty").getByRole("alert")).toContainText(
    "permission was denied",
  );
  await page
    .getByRole("button", { name: "Try demo", exact: true })
    .first()
    .click();
  await expect(page.locator(".sample-label")).toHaveText("Sample photos");
});
test("both themes and all languages preserve composition across six widths", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.goto(STUDIO);
  await fillStrip(page);
  await editorTool(page, "Background");
  await page
    .locator(".background-options")
    .getByRole("button", { name: "Soft Pink", exact: true })
    .click();
  await editorTool(page, "Stickers");
  await page
    .locator(".sticker-options")
    .getByRole("button", { name: "Heart", exact: true })
    .click();
  await expect(page.locator(".canvas-wrap")).toHaveAttribute(
    "aria-busy",
    "false",
  );
  for (const theme of ["light", "dark"]) {
    await chooseLanguage(page, "en");
    if (theme === "dark") await chooseTheme(page, "Dark");
    for (const lang of ["en", "es", "fr", "de", "ja", "zh", "id", "ko"]) {
      await chooseLanguage(page, lang);
      await expect(page.locator("html")).toHaveAttribute("lang", lang);
      for (const width of [320, 390, 430, 768, 1024, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        await noOverflow(page);
        expect(
          await page
            .locator(".canvas-container")
            .evaluate((element) => element.getBoundingClientRect().width),
        ).toBeLessThan(width);
      }
      await page.setViewportSize({ width: 390, height: 900 });
      const results = await new AxeBuilder({ page }).analyze();
      expect(
        results.violations.map((v) => ({
          id: v.id,
          nodes: v.nodes.map((n) => n.target),
        })),
      ).toEqual([]);
    }
  }
  await chooseLanguage(page, "en");
  await chooseTheme(page, "Light");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: "output/mobile-editor.png", fullPage: true });
  await page
    .getByRole("button", { name: "Save to Gallery", exact: true })
    .click();
  await expect(page.locator(".feedback[role=status]")).toContainText("saved");
});
test("routes, focus, reduced motion and mocked support responses", async ({
  page,
  browserName,
}) => {
  // Keep provider mocks independent of the browser's service-worker routing.
  await page.addInitScript(() => {
    if (navigator.serviceWorker) {
      navigator.serviceWorker.register = async () => {
        throw new Error("Test disables service worker registration");
      };
    }
  });
  await page.route("**/api/health", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: '{"status":"ok","supportConfigured":true}',
    }),
  );
  for (const route of [
    "/",
    STUDIO,
    "/templates",
    "/gallery",
    "/demo",
    "/privacy",
    "/terms",
    "/support",
  ]) {
    await page.goto(route);
    await page.setViewportSize({ width: 320, height: 900 });
    await noOverflow(page);
    expect(
      (await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id),
    ).toEqual([]);
  }
  await page.goto(STUDIO);
  await page.keyboard.press(browserName === "webkit" ? "Alt+Tab" : "Tab");
  await expect(
    page.getByRole("link", { name: "Skip to studio" }),
  ).toBeFocused();
  expect(
    await page
      .getByRole("link", { name: "Skip to studio" })
      .evaluate((e) => getComputedStyle(e).outlineWidth),
  ).toBe("3px");
  await page.keyboard.press("Enter");
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(
    await page
      .getByRole("button", { name: "Enable camera" })
      .evaluate((e) => getComputedStyle(e).transitionDuration),
  ).toBe("0s");
  await page.goto("/support");
  await page.getByRole("button", { name: "Send Message", exact: true }).click();
  expect(
    await page
      .getByLabel("Your Name", { exact: true })
      .evaluate((e: HTMLInputElement) => e.validity.valueMissing),
  ).toBe(true);
  for (const summary of await page.locator(".support-help summary").all()) {
    await summary.click();
    await summary.click();
  }
  await page.route("**/api/support", (route) =>
    route.fulfill({
      status: 502,
      contentType: "application/json",
      body: '{"error":"Mock failed"}',
    }),
  );
  await page.getByLabel("Your Name", { exact: true }).fill("Test only");
  await page.getByLabel("Your Email", { exact: true }).fill("test@example.com");
  await page.getByLabel("Subject", { exact: true }).fill("Mock request");
  await page
    .getByLabel("Message", { exact: true })
    .fill("Intercepted locally. This never reaches the server.");
  await page.getByRole("button", { name: "Send Message", exact: true }).click();
  await expect(page.locator("form").getByRole("alert")).toBeVisible();
  await expect(page.getByLabel("Message", { exact: true })).not.toBeEmpty();
  await page.unroute("**/api/support");
  await page.route("**/api/support", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: '{"success":true}',
    }),
  );
  await page.getByRole("button", { name: "Send Message", exact: true }).click();
  await expect(page.getByRole("status")).toBeVisible();
  await expect(page.getByLabel("Message", { exact: true })).toBeEmpty();
});

test("unconfigured support clearly offers direct email", async ({ page }) => {
  await page.route("**/api/health", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: '{"status":"ok","supportConfigured":false}',
    }),
  );
  await page.goto("/support");
  await expect(page.getByRole("status")).toContainText(
    "Form delivery is currently unavailable",
  );
  await expect(
    page.getByRole("button", { name: "Send Message", exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByRole("link", { name: "gmail@tedyfazrin.com", exact: true }),
  ).toHaveAttribute("href", "mailto:gmail@tedyfazrin.com");
});
test("export failure preserves the composition and supports a retry", async ({
  page,
}) => {
  await page.goto(STUDIO);
  await fillStrip(page);
  // Block a required image for the independent export render, while retaining the existing preview.
  await page.route("**/samples/01.jpg", (route) => route.abort());
  await page.evaluate(async () => {
    const cache = await caches.keys();
    for (const key of cache) await caches.delete(key);
  });
  // Fail the image Blob encoder for the first attempt, then restore it for the retry.
  await page.evaluate(() => {
    const proto = HTMLCanvasElement.prototype;
    (
      window as unknown as { originalEncoder: typeof proto.toBlob }
    ).originalEncoder = proto.toBlob;
    proto.toBlob = () => {
      throw new Error("Synthetic export failure");
    };
  });
  await page
    .getByRole("button", { name: "Download Strip", exact: true })
    .click();
  await expect(page.locator('.feedback[role="alert"]')).toContainText(
    "could not be exported",
  );
  await expect(page.locator(".canvas-wrap")).toBeVisible();
  await page.unroute("**/samples/01.jpg");
  await page.evaluate(() => {
    HTMLCanvasElement.prototype.toBlob = (
      window as unknown as {
        originalEncoder: typeof HTMLCanvasElement.prototype.toBlob;
      }
    ).originalEncoder;
  });
  const download = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Download Strip", exact: true })
    .click();
  await download;
});
test("storage failure does not claim a gallery save or lose existing data", async ({
  page,
}) => {
  await page.goto(STUDIO);
  await fillStrip(page);
  await page
    .getByRole("button", { name: "Save to Gallery", exact: true })
    .click();
  await expect(page.locator(".feedback[role=status]")).toContainText("saved");
  await page.evaluate(() => {
    const add = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args: Parameters<typeof add>) {
      if (this.name === "gallery")
        throw new DOMException("Full", "QuotaExceededError");
      return add.apply(this, args);
    };
  });
  await page
    .getByRole("button", { name: "Save to Gallery", exact: true })
    .click();
  await expect(page.locator('.feedback[role="alert"]')).toContainText(
    "storage is unavailable or full",
  );
  await expect(
    page.getByRole("button", { name: "Download Strip", exact: true }),
  ).toBeEnabled();
  await page
    .locator(".session-nav")
    .getByRole("button", { name: /Gallery/ })
    .click();
  await expect(page.locator(".gallery-grid article")).toHaveCount(1);
  const download = page.waitForEvent("download");
  await galleryAction(page, "Download");
  await download;
});
test("pointer editing changes canonical coordinates after responsive resizing", async ({
  page,
}) => {
  await page.goto(STUDIO);
  await fillStrip(page);
  await editorTool(page, "Stickers");
  await page.getByRole("button", { name: "Heart", exact: true }).click();
  await expect(page.locator(".canvas-wrap")).toHaveAttribute(
    "aria-busy",
    "false",
  );
  await page.setViewportSize({ width: 768, height: 900 });
  const canvas = page.locator(".upper-canvas");
  await canvas.scrollIntoViewIfNeeded();
  const box = await canvas.boundingBox();
  if (!box) throw new Error("Missing canvas");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(
    box.x + box.width / 2 + 20,
    box.y + box.height / 2 + 20,
    { steps: 8 },
  );
  await page.mouse.up();
  await expect(page.locator(".canvas-wrap")).toHaveAttribute(
    "aria-busy",
    "false",
  );
  expect(
    Number(
      await page
        .getByLabel("Horizontal position", { exact: true })
        .inputValue(),
    ),
  ).toBeGreaterThan(300);
  expect(
    Number(
      await page.getByLabel("Vertical position", { exact: true }).inputValue(),
    ),
  ).toBeGreaterThan(900);
});
test("capture layout and supporting routes reflow in both themes and all languages", async ({
  page,
}) => {
  test.setTimeout(180_000);
  for (const route of [
    "/",
    STUDIO,
    "/templates",
    "/gallery",
    "/demo",
    "/privacy",
    "/terms",
    "/support",
  ]) {
    await page.goto(route);
    for (const dark of [false, true]) {
      if (dark) await chooseTheme(page, "Dark");
      for (const lang of ["en", "es", "fr", "de", "ja", "zh", "id", "ko"]) {
        await chooseLanguage(page, lang);
        for (const width of [320, 390, 430, 768, 1024, 1440]) {
          await page.setViewportSize({ width, height: 900 });
          await noOverflow(page);
        }
      }
      await chooseLanguage(page, "en");
      if (dark) await chooseTheme(page, "Light");
    }
  }
});

test("touch selection and native editing controls remain usable", async ({
  browser,
}) => {
  const context = await browser.newContext({
    hasTouch: true,
    viewport: { width: 390, height: 844 },
  });
  const page = await context.newPage();
  await page.goto(
    new URL(STUDIO, process.env.PHOTOBOOTH_URL ?? "http://localhost:3020").href,
  );
  await fillStrip(page);
  await editorTool(page, "Stickers");
  await page.getByRole("button", { name: "Heart", exact: true }).tap();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Close", exact: true })
    .click();
  await expect(page.locator(".canvas-wrap")).toHaveAttribute(
    "aria-busy",
    "false",
  );
  await expect(page.locator('[data-slot="drawer-overlay"]')).toHaveCount(0);
  const canvas = page.locator(".upper-canvas");
  await canvas.scrollIntoViewIfNeeded();
  const box = await canvas.boundingBox();
  if (!box) throw new Error("Missing canvas");
  await page.touchscreen.tap(box.x + 5, box.y + 5);
  await editorTool(page, "Stickers");
  await expect(
    page.getByRole("combobox", { name: "Selected sticker", exact: true }),
  ).toHaveValue("");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Close", exact: true })
    .click();
  await expect(page.locator('[data-slot="drawer-overlay"]')).toHaveCount(0);
  await canvas.scrollIntoViewIfNeeded();
  const center = (await canvas.boundingBox())!;
  await page.touchscreen.tap(
    center.x + center.width / 2,
    center.y + center.height / 2,
  );
  await editorTool(page, "Stickers");
  await expect(
    page.getByRole("combobox", { name: "Selected sticker", exact: true }),
  ).not.toHaveValue("");
  const slider = page.getByLabel("Size", { exact: true });
  await slider.scrollIntoViewIfNeeded();
  await slider.tap();
  await noOverflow(page);
  await page.getByRole("button", { name: "Remove sticker", exact: true }).tap();
  await expect(page.locator(".sticker-controls")).toHaveCount(0);
  await context.close();
});

test("site links, countdown choices, and 200 percent text size work", async ({
  page,
}) => {
  await page.goto(STUDIO);
  const countdown = page.getByLabel("Countdown", { exact: true });
  await expect(async () => {
    await countdown.selectOption("5");
    await expect(countdown).toHaveValue("5", { timeout: 500 });
  }).toPass({ timeout: 5000 });
  await page.getByRole("link", { name: "Demo", exact: true }).click();
  await expect(page).toHaveURL(/\/demo$/);
  await page
    .locator("footer")
    .getByRole("link", { name: "Support Center", exact: true })
    .click();
  await expect(page).toHaveURL(/\/support$/);
  await page
    .locator("footer")
    .getByRole("link", { name: "Privacy Policy", exact: true })
    .click();
  await expect(page).toHaveURL(/\/privacy$/);
  await page
    .getByRole("link", { name: "Back to Photo Booth", exact: true })
    .click();
  await expect(page).toHaveURL(/\/$/);
  await page
    .locator("footer")
    .getByRole("link", { name: "Terms of Service", exact: true })
    .click();
  await expect(page).toHaveURL(/\/terms$/);
  await page
    .getByRole("link", { name: "Photo Booth by Tedy Fazrin", exact: true })
    .click();
  await expect(page).toHaveURL(/\/$/);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "200%";
  });
  await noOverflow(page);
  await expect(
    page.getByRole("button", { name: "Start Photobooth", exact: true }),
  ).toBeVisible();
  await page.goto("/support");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "200%";
  });
  await noOverflow(page);
});

test("imports photos, restores edits, and reopens the saved project", async ({
  page,
}) => {
  await page.goto(STUDIO);
  await openLayoutPicker(page);
  await page.getByRole("button", { name: /^Triple strip/ }).click();
  const [picker] = await Promise.all([
    page.waitForEvent("filechooser"),
    page.getByRole("button", { name: "Import photos", exact: true }).click(),
  ]);
  await picker.setFiles([
    "public/samples/01.jpg",
    "public/samples/02.jpg",
    "public/samples/03.jpg",
  ]);
  const photos = page.locator(".photo-tray img");
  await expect(photos).toHaveCount(3);
  const second = await photos.nth(1).getAttribute("src");
  await page
    .getByRole("button", { name: "Move photo 2 earlier", exact: true })
    .click();
  await expect(photos.first()).toHaveAttribute("src", second!);
  const [replacement] = await Promise.all([
    page.waitForEvent("filechooser"),
    page.getByRole("button", { name: "Replace photo 3" }).click(),
  ]);
  await replacement.setFiles("public/samples/04.jpg");
  await expect(
    page.getByRole("button", { name: "Edit photo strip", exact: true }),
  ).toBeEnabled();
  await page
    .getByRole("button", { name: "Edit photo strip", exact: true })
    .click();
  await editorTool(page, "Stickers");
  await page.getByRole("button", { name: "Heart", exact: true }).click();
  const selected = page.getByRole("combobox", {
    name: "Selected sticker",
    exact: true,
  });
  await expect(selected.locator("option")).toHaveCount(2);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(selected).toHaveCount(0);
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  await expect(selected.locator("option")).toHaveCount(2);
  await expect(page.getByText("Draft saved on this device.")).toBeVisible();

  await page.reload();
  await page.getByRole("button", { name: "Resume draft", exact: true }).click();
  await editorTool(page, "Stickers");
  await expect(selected.locator("option")).toHaveCount(2);
  await page.getByRole("button", { name: "Save Project", exact: true }).click();
  await expect(
    page.getByText("Editable project saved on this device."),
  ).toBeVisible();
  await page
    .locator(".session-nav")
    .getByRole("button", { name: /Gallery/ })
    .click();
  await page.getByRole("button", { name: "Open project", exact: true }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await editorTool(page, "Stickers");
  await expect(selected.locator("option")).toHaveCount(2);

  const storedOriginals = await page.evaluate(async () => {
    const request = indexedDB.open("photobooth-studio-db");
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    try {
      const assets = db.transaction("assets").objectStore("assets").getAll();
      const rows = await new Promise<
        Array<{
          originalBlob?: Blob;
          originalBytes?: ArrayBuffer;
          originalName?: string;
        }>
      >((resolve, reject) => {
        assets.onsuccess = () => resolve(assets.result);
        assets.onerror = () => reject(assets.error);
      });
      return rows
        .filter(
          (asset) =>
            asset.originalBlob?.size ?? asset.originalBytes?.byteLength,
        )
        .map((asset) => asset.originalName);
    } finally {
      db.close();
    }
  });
  expect(storedOriginals).toEqual(
    expect.arrayContaining(["01.jpg", "02.jpg", "04.jpg"]),
  );
});

test("migrates valid legacy photos and retains a downloadable corrupt backup", async ({
  page,
}) => {
  const { readFile } = await import("node:fs/promises");
  const jpeg = (await readFile("public/samples/01.jpg")).toString("base64");
  const raw = JSON.stringify([
    {
      id: "legacy-valid",
      src: `data:image/jpeg;base64,${jpeg}`,
      timestamp: 1_700_000_000_000,
    },
    {
      id: "legacy-invalid",
      src: "data:image/jpeg;base64,aW52YWxpZA==",
      timestamp: 1_700_000_000_001,
    },
  ]);
  await page.addInitScript((value) => {
    if (!sessionStorage.getItem("legacy-fixture")) {
      localStorage.setItem("galleryPhotos", value);
      sessionStorage.setItem("legacy-fixture", "true");
    }
  }, raw);
  await page.goto(STUDIO);
  await page
    .locator(".session-nav")
    .getByRole("button", { name: /Gallery/ })
    .click();
  await expect(page.locator(".gallery-grid article")).toHaveCount(1);
  await expect(
    page.getByText("Could not migrate legacy photo 2."),
  ).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("galleryPhotos"))).toBe(
    raw,
  );
  const download = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Download legacy gallery data" })
    .click();
  expect((await download).suggestedFilename()).toBe(
    "photobooth-legacy-gallery.json",
  );

  await galleryAction(page, "Delete");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page.locator(".gallery-grid article")).toHaveCount(0);
  await page.reload();
  await page
    .locator(".session-nav")
    .getByRole("button", { name: /Gallery/ })
    .click();
  await expect(
    page.getByText("Could not migrate legacy photo 2."),
  ).toBeVisible();
  await expect(page.locator(".gallery-grid article")).toHaveCount(0);
});

test("downloads a high-resolution image, a print PDF, and an animated GIF", async ({
  page,
}) => {
  const { readFile } = await import("node:fs/promises");
  await page.goto(STUDIO);
  await fillStrip(page);
  await openExport(page);
  const supportsWebp = await page.evaluate(() =>
    document
      .createElement("canvas")
      .toDataURL("image/webp")
      .startsWith("data:image/webp"),
  );
  const fileFormat = supportsWebp ? "webp" : "png";
  if (supportsWebp) await chooseOption(page, "File format", "WebP");
  else {
    await page.getByRole("combobox", { name: "File format" }).click();
    await expect(
      page.getByRole("option", { name: "WebP", exact: true }),
    ).toHaveCount(0);
    await page.getByRole("option", { name: "PNG", exact: true }).click();
  }
  await page.getByText("Image options", { exact: true }).click();
  await chooseOption(page, "Export size", "High resolution");
  const [imageDownload] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Download Strip", exact: true }).click(),
  ]);
  const imageBytes = await readFile((await imageDownload.path())!);
  expect(imageDownload.suggestedFilename().endsWith(`.${fileFormat}`)).toBe(
    true,
  );
  if (supportsWebp) expect(imageBytes.subarray(8, 12).toString()).toBe("WEBP");
  else expect(imageBytes.subarray(1, 4).toString()).toBe("PNG");
  const dimensions = await page.evaluate(
    async ({ bytes, fileFormat }) => {
      const image = await createImageBitmap(
        new Blob([Uint8Array.from(bytes)], { type: `image/${fileFormat}` }),
      );
      const result = { width: image.width, height: image.height };
      image.close();
      return result;
    },
    { bytes: Array.from(imageBytes), fileFormat },
  );
  expect(dimensions).toEqual({ width: 1200, height: 3600 });
  await page.getByRole("tab", { name: "Print", exact: true }).click();
  await chooseOption(page, "Paper size", "2 × 6 in");
  await expect(
    page.getByRole("tab", { name: "Print", exact: true }),
  ).toHaveAttribute("aria-selected", "true");
  const [pdf] = await Promise.all([
    page.waitForEvent("download"),
    page
      .getByRole("button", { name: "Download print PDF", exact: true })
      .click(),
  ]);
  const pdfBytes = await readFile((await pdf.path())!);
  expect(pdfBytes.toString("ascii", 0, 5)).toBe("%PDF-");
  expect(pdfBytes.toString("latin1")).toMatch(
    /\/MediaBox \[0 0 144\.?0* 432\.?0*\]/,
  );
  await page.getByRole("tab", { name: "Animation", exact: true }).click();
  await chooseOption(page, "Playback", "Back and forth");
  const [gif] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Download GIF", exact: true }).click(),
  ]);
  const gifBytes = await readFile((await gif.path())!);
  expect(gifBytes.toString("ascii", 0, 6)).toBe("GIF89a");
  expect(gifBytes.readUInt16LE(6)).toBe(480);
  expect(gifBytes.readUInt16LE(8)).toBe(480);
});

test("opens a saved draft and edits it after an offline reload", async ({
  page,
  context,
}) => {
  await page.goto(STUDIO);
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  await fillStrip(page);
  await expect(page.getByText("Draft saved on this device.")).toBeVisible();
  await context.setOffline(true);
  try {
    await page.reload();
    await expect(
      page.getByText(
        "Offline. You can keep editing and saving on this device.",
      ),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "Resume draft", exact: true })
      .click();
    await editorTool(page, "Stickers");
    await page.getByRole("button", { name: "Heart", exact: true }).click();
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: "Download Strip", exact: true }).click(),
    ]);
    expect(download.suggestedFilename()).toMatch(/\.png$/);
  } finally {
    await context.setOffline(false);
  }
});

test("backs up and imports an editable custom-template project", async ({
  page,
}) => {
  await page.goto(STUDIO);
  await openLayoutPicker(page);
  await page.getByRole("button", { name: /Custom template builder/ }).click();
  await page
    .getByRole("textbox", { name: "Name", exact: true })
    .fill("Portrait postcard");
  await page.getByRole("spinbutton", { name: "Photos", exact: true }).fill("1");
  await page
    .getByRole("button", { name: "Create & Use Template", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: /Portrait postcard/ }),
  ).toHaveAttribute("aria-pressed", "true");
  await fillStrip(page, 1);
  await editorTool(page, "Stickers");
  await page.getByRole("button", { name: "Heart", exact: true }).click();
  const [backup] = await Promise.all([
    page.waitForEvent("download"),
    sessionAction(page, "Backup (.zip)"),
  ]);
  expect(backup.suggestedFilename()).toMatch(/\.photobooth\.zip$/);
  await page
    .locator(".session-nav")
    .getByRole("button", { name: /Gallery/ })
    .click();
  const [file] = await Promise.all([
    page.waitForEvent("filechooser"),
    page
      .getByRole("button", { name: "Import project backup", exact: true })
      .click(),
  ]);
  await file.setFiles({
    name: backup.suggestedFilename(),
    mimeType: "application/zip",
    buffer: await (
      await import("node:fs/promises")
    ).readFile((await backup.path())!),
  });
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(
    page.getByText("Project imported and saved on this device."),
  ).toBeVisible();
  await editorTool(page, "Stickers");
  await expect(
    page
      .getByRole("combobox", { name: "Selected sticker", exact: true })
      .locator("option"),
  ).toHaveCount(2);
});

test("renders functional template routes and a sitemap of existing URLs", async ({
  page,
  request,
}) => {
  await page.goto("/korean-photobooth");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Korean four-cut photobooth",
  );
  await openLayoutPicker(page);
  await expect(
    page.getByRole("button", { name: /Life Four-Cuts/ }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("link[rel=canonical]")).toHaveAttribute(
    "href",
    /\/korean-photobooth$/,
  );
  const sitemap = await (await request.get("/sitemap.xml")).text();
  expect(sitemap).toContain("/photo-collage-maker");
  expect(sitemap).not.toContain("hreflang");
  expect((await request.get("/unknown-studio")).status()).toBe(404);
  await mkdir("output", { recursive: true });
  await page.screenshot({
    path: "output/desktop-templates.png",
    fullPage: true,
  });
  await page.goto("/polaroid-maker");
  await page.setViewportSize({ width: 390, height: 844 });
  await chooseLanguage(page, "de");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sofortbild-Rahmen erstellen");
  await expect(page.getByRole("heading", { name: "Dieses Layout verwenden" })).toBeVisible();
  await noOverflow(page);
});

test("records a camera GIF and opens it from the local gallery", async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== "chromium", "Uses Chromium’s synthetic media device.");
  await page.goto(STUDIO);
  await page
    .getByRole("button", { name: "Enable camera", exact: true })
    .click();
  await expect(page.locator(".stage-toolbar")).toContainText(/Camera ready/);
  await page.getByLabel("Countdown", { exact: true }).selectOption("0");
  await page
    .getByRole("button", { name: "Capture settings", exact: true })
    .click();
  await page.getByRole("checkbox", { name: "Rule-of-thirds grid" }).check();
  await page.screenshot({ path: "output/desktop-camera.png", fullPage: true });
  await page
    .getByRole("button", { name: "Capture 2-second GIF", exact: true })
    .click();
  await expect(
    page.getByRole("img", { name: "Recorded camera GIF" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Save to Gallery", exact: true })
    .click();
  await expect(
    page.getByText("Your photo has been saved to the gallery."),
  ).toBeVisible();
  await page
    .locator(".session-nav")
    .getByRole("button", { name: /Gallery/ })
    .click();
  await expect(page.locator(".gallery-grid article")).toHaveCount(1);
  await page
    .locator(".gallery-grid img")
    .evaluate((img: HTMLImageElement) => img.decode());
  await page.screenshot({ path: "output/desktop-gallery.png", fullPage: true });
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    galleryAction(page, "Download"),
  ]);
  expect(download.suggestedFilename()).toMatch(/\.gif$/);
});

test("shows and applies camera controls advertised by the active track", async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== "chromium", "Extends Chromium’s synthetic media track.");
  await page.addInitScript(() => {
    const proto = MediaStreamTrack.prototype;
    const getCapabilities = proto.getCapabilities;
    const getSettings = proto.getSettings;
    const applyConstraints = proto.applyConstraints;
    const applied = new WeakMap<MediaStreamTrack, Record<string, unknown>>();
    proto.getCapabilities = function () {
      return {
        ...getCapabilities.call(this),
        zoom: { min: 1, max: 4, step: 0.1 },
        torch: true,
      };
    };
    proto.getSettings = function () {
      return {
        ...getSettings.call(this),
        zoom: 1,
        torch: false,
        ...applied.get(this),
      };
    };
    proto.applyConstraints = function (constraints) {
      const controls = constraints?.advanced?.[0];
      if (controls && "torch" in controls) {
        applied.set(this, { ...controls });
        return Promise.resolve();
      }
      return applyConstraints.call(this, constraints);
    };
  });
  await page.goto(STUDIO);
  await page
    .getByRole("button", { name: "Enable camera", exact: true })
    .click();
  await expect(page.locator(".stage-toolbar")).toContainText("Camera ready");
  await page
    .getByRole("button", { name: "Capture settings", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toContainText(/\d+ × \d+/);
  await page.getByText("Camera hardware controls", { exact: true }).click();
  await page.getByRole("spinbutton", { name: "Zoom", exact: true }).fill("2");
  await page.getByRole("checkbox", { name: "Torch", exact: true }).check();
  await page
    .getByRole("button", { name: "Apply camera settings", exact: true })
    .click();
  await expect(
    page.getByRole("spinbutton", { name: "Zoom", exact: true }),
  ).toHaveAttribute("value", "2");
  await expect(
    page.getByRole("checkbox", { name: "Torch", exact: true }),
  ).toBeChecked();
  await expect(page.getByLabel("White balance", { exact: true })).toHaveCount(
    0,
  );
});

test("records a silent clip in a format supported by the active browser", async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== "chromium", "Uses Chromium’s synthetic media device.");
  await page.goto(STUDIO);
  await page
    .getByRole("button", { name: "Enable camera", exact: true })
    .click();
  await expect(page.locator(".stage-toolbar")).toContainText("Camera ready");
  await page.getByLabel("Countdown", { exact: true }).selectOption("0");
  await page
    .getByRole("button", { name: "Capture settings", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Record 3-second clip", exact: true })
    .click();
  await expect(page.locator(".motion-preview video")).toBeVisible();
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page
      .locator(".motion-preview")
      .getByRole("link", { name: /^Download / })
      .click(),
  ]);
  const bytes = await (
    await import("node:fs/promises")
  ).readFile((await download.path())!);
  expect(bytes.length).toBeGreaterThan(1_000);
  if (download.suggestedFilename().endsWith(".mp4")) {
    expect(bytes.toString("ascii", 4, 8)).toBe("ftyp");
  } else {
    expect(download.suggestedFilename()).toMatch(/\.webm$/);
    expect(bytes.readUInt32BE(0)).toBe(0x1a45dfa3);
  }
});

test("hands a prepared image File to the browser share action", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperties(navigator, {
      canShare: {
        value: (data: ShareData) => data.files?.[0]?.type === "image/png",
      },
      share: {
        value: async (data: ShareData) => {
          const file = data.files?.[0];
          document.documentElement.dataset.sharedFile = file
            ? `${file.name}:${file.type}:${file.size}`
            : "";
        },
      },
    });
  });
  await page.goto(STUDIO);
  await fillStrip(page);
  await openExport(page);
  await page
    .getByRole("button", { name: "Prepare image to share", exact: true })
    .click();
  await page.getByRole("button", { name: "Share image", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute(
    "data-shared-file",
    /photobooth-\d+\.png:image\/png:[1-9]\d+/,
  );
});

test("uses a template from mobile navigation and opens a studio command", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  const navigation = page.getByRole("navigation", {
    name: "Mobile navigation",
  });
  await expect(navigation).toBeVisible();
  await navigation
    .getByRole("link", { name: "Templates", exact: true })
    .click();
  await expect(page).toHaveURL(/\/templates$/);
  await page
    .getByRole("searchbox", { name: "Search templates" })
    .fill("single instant");
  await page.getByRole("button", { name: /Single Instant/ }).click();
  await page
    .getByRole("dialog")
    .getByRole("link", { name: "Use this template" })
    .click();
  await expect(page).toHaveURL(/\/studio\?template=/);
  await expect(page.locator(".stage-toolbar")).toContainText("1 / 1");
  await page.keyboard.press("Control+k");
  const commands = page.getByRole("dialog", { name: "Studio commands" });
  await expect(commands).toBeVisible();
  await commands.getByRole("combobox").fill("gallery");
  await commands.getByRole("option", { name: "Gallery", exact: true }).click();
  await expect(page).toHaveURL(/\/gallery$/);
  await noOverflow(page);
});

test("imports a photo from the homepage and resizes the editor with the keyboard", async ({
  page,
}) => {
  await page.goto("/");
  const input = page.waitForEvent("filechooser");
  await page
    .getByRole("button", { name: "Upload photos", exact: true })
    .click();
  await (await input).setFiles("public/samples/01.jpg");
  await expect(page).toHaveURL(/\/studio$/);
  await expect(page.locator(".photo-tray img")).toHaveCount(1);
  await page
    .getByRole("button", { name: "Edit photo strip", exact: true })
    .click();
  await expect(page.locator(".canvas-wrap")).toHaveAttribute(
    "aria-busy",
    "false",
  );
  await editorTool(page, "Adjustments");
  const separator = page.getByRole("separator", {
    name: "Resize editor inspector",
  });
  const initial = await separator.getAttribute("aria-valuenow");
  await separator.press("ArrowLeft");
  await expect(separator).not.toHaveAttribute("aria-valuenow", initial ?? "");
  await editorTool(page, "Adjustments");
  const exposure = page.getByRole("slider", { name: "Exposure", exact: true });
  await exposure.press("ArrowRight");
  await expect(exposure).toHaveAttribute("aria-valuenow", "1");
  const exposureValue = page.getByRole("spinbutton", {
    name: "Exposure",
    exact: true,
  });
  await exposureValue.fill("25");
  await exposureValue.press("Enter");
  await expect(exposure).toHaveAttribute("aria-valuenow", "25");
  await page
    .getByRole("button", { name: "Reset exposure", exact: true })
    .click();
  await expect(exposure).toHaveAttribute("aria-valuenow", "0");
  await editorTool(page, "Layers");
  await expect(
    page.getByRole("button", { name: "Layers", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
});

test("reorders photos and editor layers from their keyboard drag handles", async ({
  page,
}) => {
  await page.goto(STUDIO);
  await openLayoutPicker(page);
  await page.getByRole("button", { name: /^Triple strip/ }).click();
  const [picker] = await Promise.all([
    page.waitForEvent("filechooser"),
    page.getByRole("button", { name: "Import photos", exact: true }).click(),
  ]);
  await picker.setFiles([
    "public/samples/01.jpg",
    "public/samples/02.jpg",
    "public/samples/03.jpg",
  ]);
  const photos = page.locator(
    ".session-frame:not([data-dnd-placeholder]) .frame-image > img",
  );
  await expect(photos).toHaveCount(3);
  const second = await photos.nth(1).getAttribute("src");
  if (!second) throw new Error("Missing second photo");

  const frame = page.getByRole("button", { name: "Move photo 2", exact: true });
  await frame.focus();
  await page.keyboard.press("Space");
  await expect(
    page.locator(
      '.session-frame[data-dragging="true"]:not([data-dnd-placeholder])',
    ),
  ).toHaveCount(1);
  await page.keyboard.press("ArrowLeft");
  await expect(photos.first()).toHaveAttribute("src", second);
  await page.keyboard.press("Space");
  await expect(
    page.locator(
      '.session-frame[data-dragging="true"]:not([data-dnd-placeholder])',
    ),
  ).toHaveCount(0);
  await expect(photos).toHaveCount(3);
  await expect(photos.first()).toHaveAttribute("src", second);

  await page
    .getByRole("button", { name: "Edit photo strip", exact: true })
    .click();
  await editorTool(page, "Stickers");
  await page.getByRole("button", { name: "Heart", exact: true }).click();
  await page.getByRole("button", { name: "Star", exact: true }).click();
  await editorTool(page, "Layers");
  await page.locator(".layer-list").scrollIntoViewIfNeeded();
  const names = page.locator(
    ".layer-list .layer-item:not([data-dnd-placeholder]) .layer-select-btn",
  );
  await expect(names.first()).toHaveText("Star (sticker)");
  const layer = page.getByRole("button", {
    name: "Reorder Heart",
    exact: true,
  });
  await layer.focus();
  await page.keyboard.press("Space");
  await expect(layer).toHaveAttribute("aria-grabbed", "true");
  await page.keyboard.press("ArrowUp");
  await expect(names.first()).toHaveText("Heart (sticker)");
  await page.keyboard.press("Space");
  await expect(layer).toHaveAttribute("aria-grabbed", "false");
  await expect(names).toHaveCount(2);
  await expect(names.first()).toHaveText("Heart (sticker)");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(names.first()).toHaveText("Star (sticker)");
});

test("prepares offline navigation from the public homepage", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  await context.setOffline(true);
  try {
    await page.reload();
    await expect(
      page.getByRole("button", { name: "Start Photobooth", exact: true }),
    ).toBeVisible();
    await page
      .getByRole("link", { name: "Explore templates", exact: true })
      .click();
    await expect(page).toHaveURL(/\/templates$/);
    await expect(
      page.getByRole("searchbox", { name: "Search templates" }),
    ).toBeVisible();
  } finally {
    await context.setOffline(false);
  }
});

test("keeps the mobile shutter and modes reachable without scrolling", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(STUDIO);
  await page.getByRole("button", { name: "Try demo", exact: true }).click();
  const shutter = page.getByRole("button", { name: "Take Photo", exact: true });
  const bounds = await shutter.boundingBox();
  if (!bounds) throw new Error("Missing mobile shutter");
  expect(bounds.width).toBeGreaterThanOrEqual(64);
  expect(Math.abs(bounds.width - bounds.height)).toBeLessThan(2);
  expect(bounds.y + bounds.height).toBeLessThanOrEqual(844);
  await expect(
    page.getByRole("group", { name: "Capture mode" }),
  ).toBeInViewport();
  await page
    .getByRole("button", { name: "Capture settings", exact: true })
    .click();
  await expect(
    page.getByRole("dialog", { name: "Capture settings" }),
  ).toBeVisible();
});

test("fills the full rounded four-cut photo slots in the editor and export", async ({
  page,
}) => {
  await page.goto("/korean-photobooth");
  await fillStrip(page);
  const samplePixel = async (data: string) =>
    page.evaluate(async (source) => {
      const photo = new window.Image();
      photo.src = source;
      await photo.decode();
      const canvas = document.createElement("canvas");
      canvas.width = photo.naturalWidth;
      canvas.height = photo.naturalHeight;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(photo, 0, 0);
      return Array.from(ctx.getImageData(520, 415, 1, 1).data);
    }, data);
  const editorImage = await page
    .locator("canvas.lower-canvas")
    .evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL());
  const editorPixel = await samplePixel(editorImage);
  expect(editorPixel.slice(0, 3).some((value) => value < 235)).toBe(true);
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Download Strip", exact: true }).click(),
  ]);
  const path = await download.path();
  if (!path) throw new Error("Missing exported strip");
  const { readFile } = await import("node:fs/promises");
  const png = await readFile(path);
  const exportedPixel = await samplePixel(
    `data:image/png;base64,${png.toString("base64")}`,
  );
  expect(exportedPixel).toEqual(editorPixel);
});
