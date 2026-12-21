/**
 * Locales. Portuguese is the source language: UI strings are written in pt-BR
 * and passed to t(), which looks the English text up in src/i18n/catalog.
 * Shared by the proxy (edge), server and client code: no server-only imports.
 */
export const LOCALES = ["pt", "en"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "pt";
/** Set by the language switcher and by /en, /pt links (see src/proxy.ts). */
export const LOCALE_COOKIE = "rumo-locale";

export const isLocale = (v: unknown): v is Locale => typeof v === "string" && (LOCALES as readonly string[]).includes(v);

/** BCP 47 tag for <html lang> and Intl formatters. */
export const intlLocale = (l: Locale) => (l === "en" ? "en-US" : "pt-BR");

/**
 * Locale for a visitor without the cookie: Portuguese when the browser's
 * first-ranked language is Portuguese, English otherwise.
 */
export function negotiateLocale(acceptLanguage: string | null | undefined): Locale {
  const ranked = (acceptLanguage ?? "")
    .split(",")
    .map((part) => {
      const [tag, ...params] = part.trim().toLowerCase().split(";");
      const q = params.map((p) => p.trim()).find((p) => p.startsWith("q="));
      return { tag, q: q ? Number(q.slice(2)) || 0 : 1 };
    })
    .filter((x) => x.tag && x.q > 0)
    .sort((a, b) => b.q - a.q);
  const first = ranked.find((x) => x.tag !== "*");
  if (!first) return DEFAULT_LOCALE;
  return first.tag.startsWith("pt") ? "pt" : "en";
}
