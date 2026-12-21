import { DEFAULT_LOCALE, intlLocale, type Locale } from "@/i18n/config";
import { formatRelative as formatRelativeI18n } from "@/i18n/format";

const TZ = "America/Sao_Paulo";

/** "21/12/2026 14:30" (pt) · "12/21/26, 2:30 PM" (en). */
export const formatDateTime = (d: Date | string, locale: Locale = DEFAULT_LOCALE) =>
  new Intl.DateTimeFormat(intlLocale(locale), { dateStyle: "short", timeStyle: "short", timeZone: TZ }).format(new Date(d));

/** "21 de dez. de 2026" (pt) · "Dec 21, 2026" (en). */
export const formatDate = (d: Date | string, locale: Locale = DEFAULT_LOCALE) =>
  new Intl.DateTimeFormat(intlLocale(locale), { day: "2-digit", month: "short", year: "numeric", timeZone: TZ }).format(
    new Date(d),
  );

/** "45 min", "1h 30min", "2h" (same notation in both locales). */
export function formatDuration(min: number): string {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h}h ${m}min` : `${h}h`;
}

/** "há 3 dias", "ontem" (pt) · "3 days ago", "yesterday" (en). */
export const formatRelative = (d: Date | string, locale: Locale = DEFAULT_LOCALE, now = Date.now()) =>
  formatRelativeI18n(locale, d, now);
