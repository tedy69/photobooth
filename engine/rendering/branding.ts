import type { BrandingConfig } from "@/types/studio";

export function formatBrandingText(branding: BrandingConfig, createdAt: number): string {
  if (!branding.enabled) return "";
  const caption = branding.text.trim();
  if (!branding.showDate) return caption;
  const manual = branding.customDate?.trim();
  if (manual) return [caption, manual].filter(Boolean).join(" · ");
  const day = new Date(createdAt);
  if (!Number.isFinite(day.getTime())) return caption;
  const locale = branding.dateLocale ?? "en";
  const timeZone = branding.dateTimeZone ?? "UTC";
  let stamp: string;
  if (branding.dateFormat === "iso" || branding.dateFormat === "dot") {
    stamp = day.toISOString().slice(0, 10);
    if (branding.dateFormat === "dot") stamp = stamp.replaceAll("-", ".");
  } else {
    const options: Intl.DateTimeFormatOptions = {
      year: "numeric",
      month: branding.dateFormat === "long" ? "short" : "numeric",
      day: "numeric",
    };
    try {
      stamp = new Intl.DateTimeFormat(locale, { ...options, timeZone }).format(day);
    } catch {
      stamp = new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" }).format(day);
    }
  }
  return [caption, stamp].filter(Boolean).join(" · ");
}
