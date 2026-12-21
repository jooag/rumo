import { en } from "./catalog";
import type { Locale } from "./config";

export type TVars = Record<string, string | number>;
/** t("Olá, {name}", { name }) → pt source text, or its English catalog entry. */
export type T = (source: string, vars?: TVars) => string;

const interpolate = (s: string, vars?: TVars) =>
  vars ? s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m)) : s;

/**
 * Gettext-style lookup: the Portuguese source string is the key. A missing
 * English entry falls back to Portuguese (tests/unit/i18n-catalog.test.ts
 * fails the build when a literal t("…") call has no entry).
 */
export function translate(locale: Locale, source: string, vars?: TVars): string {
  return interpolate(locale === "en" ? (en[source] ?? source) : source, vars);
}

export const makeT =
  (locale: Locale): T =>
  (source, vars) =>
    translate(locale, source, vars);
