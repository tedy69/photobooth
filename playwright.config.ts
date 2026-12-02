import { defineConfig } from "@playwright/test";
const browserName =
  process.env.PHOTOBOOTH_BROWSER === "firefox"
    ? "firefox"
    : process.env.PHOTOBOOTH_BROWSER === "webkit"
      ? "webkit"
      : "chromium";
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
