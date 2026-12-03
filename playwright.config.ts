import { defineConfig } from "@playwright/test";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const browserName =
  process.env.PHOTOBOOTH_BROWSER === "firefox"
    ? "firefox"
    : process.env.PHOTOBOOTH_BROWSER === "webkit"
      ? "webkit"
      : "chromium";
// Keep Playwright Firefox separate from the real Firefox app-data directory on macOS.
const firefoxHome =
  browserName === "firefox" && process.platform === "darwin" && !process.env.CFFIXED_USER_HOME
    ? mkdtempSync(join(tmpdir(), "photobooth-firefox-home-"))
    : undefined;
const firefoxDownloads = firefoxHome && join(firefoxHome, "artifacts");
if (firefoxHome && firefoxDownloads) {
  mkdirSync(firefoxDownloads);
  process.once("exit", () => {
    rmSync(firefoxDownloads, { recursive: true, force: true });
    try {
      rmSync(firefoxHome, { recursive: true, force: true });
    } catch {
      // macOS can protect the Downloads folder Firefox creates in the temporary home.
    }
  });
}

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 60000,
  expect: { timeout: 12000 },
  workers: 2,
  reporter: [
    ["list"],
    ["html", { open: "never" }],
    [
      "json",
      {
        outputFile:
          browserName === "chromium"
            ? "output/e2e-results.json"
            : `output/e2e-results-${browserName}.json`,
      },
    ],
  ],
  use: {
    browserName,
    baseURL: process.env.PHOTOBOOTH_URL ?? "http://localhost:3020",
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
    viewport: { width: 1440, height: 1000 },
    launchOptions: {
      env: firefoxHome ? { ...process.env, CFFIXED_USER_HOME: firefoxHome } : undefined,
      downloadsPath: firefoxDownloads,
      firefoxUserPrefs: firefoxDownloads ? {
        "browser.download.dir": firefoxDownloads,
        "browser.download.folderList": 2,
        "browser.download.useDownloadDir": true,
        "browser.download.viewableInternally.enabledTypes": "",
      } : undefined,
      args:
        browserName === "chromium"
          ? [
              "--use-fake-device-for-media-stream",
              "--use-fake-ui-for-media-stream",
            ]
          : [],
    },
  },
});
