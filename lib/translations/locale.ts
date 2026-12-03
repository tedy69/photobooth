export const locales = ["en", "es", "fr", "de", "ja", "zh", "id", "ko"] as const;
export type StudioLocale = (typeof locales)[number];

export function isStudioLocale(value: string | null): value is StudioLocale {
  return value !== null && (locales as readonly string[]).includes(value);
}

type LabelValues<T extends readonly string[]> = { [Index in keyof T]: string };

export function defineLocaleMessages<const Fields extends readonly string[]>(
  fields: Fields,
  values: Record<StudioLocale, LabelValues<Fields>>,
) {
  type Messages = Record<Fields[number], string>;
  return Object.fromEntries(locales.map((locale) => [
    locale,
    Object.fromEntries(fields.map((field, index) => [field, values[locale][index]])),
  ])) as Record<StudioLocale, Messages>;
}

export function message(template: string, values: Record<string, string | number>) {
  return template.replace(/\{(\w+)\}/g, (placeholder, key: string) => String(values[key] ?? placeholder));
}
