import "server-only";
import { sql, type SQL } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import { cache } from "react";
import type { Locale } from "@/i18n/config";
import { getLocale, getRequestLocale } from "@/i18n/server";

/**
 * Language of course content for the current request. Pages get it from the
 * [lang] root segment; Route Handlers (where root params are unavailable) from
 * the language cookie / Accept-Language.
 */
export const contentLocale = cache(async (): Promise<Locale> => {
  try {
    return await getLocale();
  } catch {
    return getRequestLocale();
  }
});

/**
 * Select expression for a translatable column: the English column when the
 * locale is English and a translation exists, else the Portuguese source.
 * Usage: db.select({ title: localized(locale, courses.title, courses.titleEn) })
 */
export function localized<T = string>(locale: Locale, pt: AnyPgColumn, en: AnyPgColumn): SQL<T> | AnyPgColumn {
  return locale === "en" ? sql<T>`coalesce(${en}, ${pt})` : pt;
}

/** Same as `localized` for plain JS values already loaded from a row. */
export function pick<T>(locale: Locale, pt: T, en: T | null | undefined): T {
  return locale === "en" && en != null ? en : pt;
}
