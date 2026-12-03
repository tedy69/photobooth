import { en, es, fr, de, ja, zh, id, ko, type Translations } from "./translations";
import { isStudioLocale, locales, type StudioLocale } from "./translations/locale";

export type { Translations };

export const translations: Record<StudioLocale, Translations> = {
  en,
  es,
  fr,
  de,
  ja,
  zh,
  id,
  ko,
};

export function getSystemLanguage(): StudioLocale {
  if (typeof window === "undefined") return "en";
  const browserLang = navigator.language || navigator.languages?.[0] || "en";
  const langCode = browserLang.split("-")[0];
  if (isStudioLocale(langCode)) {
    return langCode;
  }
  return "en";
}

export function getSupportedLanguages() {
  return locales;
}

export function getLanguageName(code: string): string {
  const names: Record<string, string> = {
    en: "English",
    es: "Español",
    fr: "Français",
    de: "Deutsch",
    ja: "日本語",
    zh: "中文",
    id: "Bahasa Indonesia",
    ko: "한국어",
  };
  return names[code] || code;
}
