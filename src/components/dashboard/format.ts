/** Locale-aware formatting helpers for dashboard numbers (shared by server and client components). */
import { DEFAULT_LOCALE, intlLocale, type Locale } from "@/i18n/config";

const fmt = (locale: Locale, opts?: Intl.NumberFormatOptions) => new Intl.NumberFormat(intlLocale(locale), opts);

export const formatInt = (n: number, locale: Locale = DEFAULT_LOCALE) => fmt(locale).format(n);
/** 0.4545 → "45%" */
export const formatPct = (ratio: number, locale: Locale = DEFAULT_LOCALE) =>
  fmt(locale, { style: "percent", maximumFractionDigits: 0 }).format(ratio);
/** 0.4545 → "45,5%" (pt) · "45.5%" (en) */
export const formatPct1 = (ratio: number, locale: Locale = DEFAULT_LOCALE) =>
  fmt(locale, { style: "percent", maximumFractionDigits: 1 }).format(ratio);

/** "2026-12-14" → "14/12" (pt) · "12/14" (en) (date-only strings, no timezone shift). */
export function formatWeek(isoDate: string, locale: Locale = DEFAULT_LOCALE): string {
  const [, m, d] = isoDate.split("-");
  return locale === "en" ? `${m}/${d}` : `${d}/${m}`;
}

export const formatUpdatedAt = (iso: string, locale: Locale = DEFAULT_LOCALE) =>
  new Intl.DateTimeFormat(intlLocale(locale), {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Sao_Paulo",
  }).format(new Date(iso));

export type Delta = { label: string; trend: "up" | "down" | "flat" | "new" };

/**
 * Relative change current vs previous: "+12%", "−8%", "0%", or `newLabel` when previous is 0
 * (callers pass t("novo")).
 */
export function relativeDelta(
  current: number,
  previous: number,
  locale: Locale = DEFAULT_LOCALE,
  newLabel = "novo",
): Delta {
  if (previous === 0) return current === 0 ? { label: formatPct(0, locale), trend: "flat" } : { label: newLabel, trend: "new" };
  const change = (current - previous) / previous;
  if (Math.abs(change) < 0.005) return { label: formatPct(0, locale), trend: "flat" };
  const label = `${change > 0 ? "+" : "−"}${formatPct(Math.abs(change), locale)}`;
  return { label, trend: change > 0 ? "up" : "down" };
}

/** Track colors as CSS variables (theme-aware: they switch in .dark). */
export const TRACK_COLOR: Record<string, string> = {
  flow: "var(--flow)",
  focus: "var(--focus)",
  mastery: "var(--mastery)",
};
