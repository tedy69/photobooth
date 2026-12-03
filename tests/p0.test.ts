import { describe, expect, it } from "vitest";
import { translations } from "@/lib/i18n";
import { locales, message } from "@/lib/translations/locale";
import { publicCopy, photoCountLabel } from "@/lib/translations/public";
import { getColorCopy } from "@/lib/translations/color";
import { getSegmentationCopy } from "@/lib/translations/segmentation";
import { builderCopy, catalogCopy, templateNames } from "@/lib/translations/catalog";
import { galleryCopy } from "@/lib/translations/gallery";
import { exportCopy } from "@/lib/translations/export";
import { getStudioActions } from "@/lib/studio-copy";
import { editorToolsCopy } from "@/lib/translations/editor-tools";
import { cameraCopy } from "@/lib/translations/camera";
import { sessionCopy } from "@/lib/translations/session";
import { workspaceCopy } from "@/lib/translations/workspace";
import { filterNames, photoToolsCopy } from "@/lib/translations/photo-tools";
import { identifyHeif } from "@/lib/heif-format";
import { isAllowedImageMagicBytes } from "@/lib/archive-security";
import { getPrintLayout, getPrintPageInches, getPrintRaster, type PrintSheetOptions } from "@/engine/export/print-layout";
import { applyAdjustmentsToImageData } from "@/engine/filters/pipeline";
import { DEFAULT_MANUAL_ADJUSTMENTS } from "@/lib/schemas";
import { initialSession, sessionReducer } from "@/lib/session";
import { readFileSync } from "node:fs";
import { formatBrandingText } from "@/engine/rendering/branding";

describe("studio locale namespaces", () => {
  const namespaces = [
    (locale: (typeof locales)[number]) => publicCopy[locale],
    (locale: (typeof locales)[number]) => translations[locale],
    (locale: (typeof locales)[number]) => catalogCopy[locale],
    (locale: (typeof locales)[number]) => templateNames[locale],
    (locale: (typeof locales)[number]) => builderCopy[locale],
    (locale: (typeof locales)[number]) => galleryCopy[locale],
    (locale: (typeof locales)[number]) => exportCopy[locale],
    getStudioActions,
    (locale: (typeof locales)[number]) => workspaceCopy[locale],
    (locale: (typeof locales)[number]) => editorToolsCopy[locale],
    (locale: (typeof locales)[number]) => cameraCopy[locale],
    (locale: (typeof locales)[number]) => sessionCopy[locale],
    (locale: (typeof locales)[number]) => filterNames[locale],
    (locale: (typeof locales)[number]) => photoToolsCopy[locale],
    getColorCopy,
    getSegmentationCopy,
  ];
  const tokens = (value: string) => [...value.matchAll(/\{(\w+)\}/g)].map(([, token]) => token).sort();

  it.each(locales)("%s has complete message keys and consistent placeholders", (locale) => {
    for (const namespace of namespaces) {
      const expected = Object.entries(namespace("en"));
      const actual = Object.entries(namespace(locale));
      expect(actual.map(([key]) => key).sort()).toEqual(expected.map(([key]) => key).sort());
      const english = new Map(expected);
      for (const [key, value] of actual) {
        expect(value.trim(), key).not.toBe("");
        expect(tokens(value), key).toEqual(tokens(english.get(key)!));
      }
    }
  });

  it("formats plural messages and interpolates named values", () => {
    expect(photoCountLabel("en", 1)).toBe("1 photo");
    expect(photoCountLabel("en", 2)).toBe("2 photos");
    expect(photoCountLabel("ja", 3)).toBe("写真3枚");
    expect(message("{count} of {total}", { count: 2, total: 4 })).toBe("2 of 4");
  });

  it("formats a saved caption using the project language and time zone", () => {
    const day = Date.parse("2026-12-02T19:15:00Z");
    expect(formatBrandingText({
      enabled: true, text: "", showDate: true, dateFormat: "long", dateLocale: "de",
      dateTimeZone: "Asia/Jakarta", fontFamily: "Georgia", color: "#000000", backgroundColor: "#ffffff",
    }, day)).toBe(new Intl.DateTimeFormat("de", { year: "numeric", month: "short", day: "numeric", timeZone: "Asia/Jakarta" }).format(new Date(day)));
  });
});

describe("HEIF originals", () => {
  const fixture = new Uint8Array(readFileSync("tests/fixtures/landscape.heic"));

  it("recognizes an actual HEIC container and accepts it for original-image validation", () => {
    expect(identifyHeif(fixture)).toBe("image/heic");
    expect(isAllowedImageMagicBytes(fixture, "image/heic")).toBe(true);
    expect(isAllowedImageMagicBytes(fixture, "image/png")).toBe(false);
  });

  it("rejects a truncated ftyp box and keeps AVIF separate", () => {
    expect(identifyHeif(fixture.subarray(0, 16))).toBeUndefined();
    const avif = Uint8Array.from(fixture);
    avif.set([97, 118, 105, 102], 8);
    expect(identifyHeif(avif)).toBeUndefined();
  });
});

describe("print geometry", () => {
  const options: PrintSheetOptions = {
    pageSize: "2x6", orientation: "portrait", targetPpi: 300, bleedMm: 0, cropMarks: false, copiesPerPage: 1,
  };
  it("places a classic strip at its full 2 × 6 in and 300 PPI", () => {
    const result = getPrintRaster(options, 600, 1800);
    expect(result.layout.placements).toEqual([{ x: 0, y: 0, drawW: 2, drawH: 6 }]);
    expect(result.raster).toEqual({ width: 600, height: 1800, scale: 1 });
    expect(result.ppi).toBe(300);
  });
  it.each([
    ["2x6", 2, 6], ["4x6", 4, 6], ["5x7", 5, 7], ["6x8", 6, 8],
    ["a5", 148 / 25.4, 210 / 25.4], ["a4", 210 / 25.4, 297 / 25.4],
  ] as const)("keeps %s page, copies, and marks inside the MediaBox geometry", (pageSize, width, height) => {
    expect(getPrintPageInches({ ...options, pageSize })).toEqual({ widthIn: width, heightIn: height });
    const sheet = getPrintLayout({ ...options, pageSize, orientation: "landscape", cropMarks: true, copiesPerPage: 4 }, 1 / 3);
    expect(sheet.placements).toHaveLength(4);
    expect(sheet.marks).toHaveLength(32);
    for (const p of sheet.placements) {
      expect(p.drawW / p.drawH).toBeCloseTo(1 / 3, 9);
      expect(p.x + p.drawW).toBeLessThanOrEqual(height);
      expect(p.y + p.drawH).toBeLessThanOrEqual(width);
    }
    for (const [a, b, c, d] of sheet.marks) {
      expect([a, c].every((x) => x >= 0 && x <= height)).toBe(true);
      expect([b, d].every((y) => y >= 0 && y <= width)).toBe(true);
    }
  });
});

describe("photo filters", () => {
  it("keeps capture presets aligned through reorder and retake", () => {
    const first = sessionReducer(initialSession, { type: "capture", src: "a", count: 4, preset: "original" });
    const second = sessionReducer(first, { type: "capture", src: "b", count: 4, preset: "sepia" });
    const reordered = sessionReducer(second, { type: "reorder", fromIndex: 1, toIndex: 0 });
    expect(reordered.photoPresets).toEqual(["sepia", "original"]);
    const retake = sessionReducer(reordered, { type: "retake", index: 0 });
    expect(sessionReducer(retake, { type: "capture", src: "new", count: 4, preset: "original" }).photoPresets).toEqual(["original", "original"]);
  });

  it("produces deterministic grain and preserves alpha", () => {
    const bytes = [0, 0, 0, 0, 84, 90, 99, 140, 119, 108, 101, 255];
    const run = () => applyAdjustmentsToImageData(
      { width: 3, height: 1, data: new Uint8ClampedArray(bytes) } as ImageData,
      { ...DEFAULT_MANUAL_ADJUSTMENTS, grain: 90, exposure: 14 },
    ).data;
    expect(run()).toEqual(run());
    expect([...run().filter((_, index) => index % 4 === 3)]).toEqual([0, 140, 255]);
    expect([...run().slice(0, 4)]).toEqual(bytes.slice(0, 4));
  });
});
