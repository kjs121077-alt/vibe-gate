export const LOCALES = ["en", "ko"] as const;
export type Locale = (typeof LOCALES)[number];
export const LOCALE_COOKIE = "vibe-gate-locale";

export const isLocale = (value: unknown): value is Locale => LOCALES.includes(value as Locale);

/** The language the person picked, or English. The browser's language is deliberately not followed. */
export function chooseLocale(cookie: string | undefined): Locale {
  return isLocale(cookie) ? cookie : "en";
}
