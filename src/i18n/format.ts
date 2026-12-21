/** Locale-aware formatting shared by server and client components. */
import { intlLocale, type Locale } from "./config";

const TZ = "America/Sao_Paulo";

export function formatDate(locale: Locale, d: Date | string, opts: Intl.DateTimeFormatOptions = { dateStyle: "long" }): string {
  return new Intl.DateTimeFormat(intlLocale(locale), { timeZone: TZ, ...opts }).format(new Date(d));
}

export const formatInt = (locale: Locale, n: number) => new Intl.NumberFormat(intlLocale(locale)).format(n);

export const formatPct = (locale: Locale, ratio: number, maxFractionDigits = 0) =>
  new Intl.NumberFormat(intlLocale(locale), { style: "percent", maximumFractionDigits: maxFractionDigits }).format(ratio);

export function formatRelative(locale: Locale, d: Date | string, now = Date.now()): string {
  const rtf = new Intl.RelativeTimeFormat(intlLocale(locale), { numeric: "auto" });
  const diff = (new Date(d).getTime() - now) / 1000;
  const abs = Math.abs(diff);
  if (abs < 60) return locale === "en" ? "just now" : "agora";
  if (abs < 3600) return rtf.format(Math.round(diff / 60), "minute");
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), "hour");
  if (abs < 86400 * 30) return rtf.format(Math.round(diff / 86400), "day");
  if (abs < 86400 * 365) return rtf.format(Math.round(diff / (86400 * 30)), "month");
  return rtf.format(Math.round(diff / (86400 * 365)), "year");
}
