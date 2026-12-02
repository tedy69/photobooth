import { en, es, fr, de, ja, zh, id, ko, type Translations } from "./translations";

export type { Translations };

export const translations: Record<string, Translations> = {
  en,
  es,
  fr,
  de,
  ja,
  zh,
  id,
  ko,
};

export function getSystemLanguage(): string {
  if (typeof window === "undefined") return "en";
  const browserLang = navigator.language || navigator.languages?.[0] || "en";
  const langCode = browserLang.split("-")[0];
  if (translations[langCode]) {
    return langCode;
  }
  return "en";
}

export function getSupportedLanguages() {
  return Object.keys(translations);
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
