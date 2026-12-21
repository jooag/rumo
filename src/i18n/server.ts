import "server-only";
import { cookies, headers } from "next/headers";
import { lang } from "next/root-params";
import { cache } from "react";
import { DEFAULT_LOCALE, isLocale, LOCALE_COOKIE, negotiateLocale, type Locale } from "./config";
import { makeT, type T } from "./translate";

/** Locale of the current page render (the [lang] root segment set by src/proxy.ts). */
export async function getLocale(): Promise<Locale> {
  const l = await lang();
  return isLocale(l) ? l : DEFAULT_LOCALE;
}

export async function getT(): Promise<T> {
  return makeT(await getLocale());
}

/**
 * Locale in Route Handlers (root params are not available there): the
 * switcher cookie, else Accept-Language, like the proxy.
 */
export const getRequestLocale = cache(async (): Promise<Locale> => {
  const c = (await cookies()).get(LOCALE_COOKIE)?.value;
  if (isLocale(c)) return c;
  return negotiateLocale((await headers()).get("accept-language"));
});

export async function getRequestT(): Promise<T> {
  return makeT(await getRequestLocale());
}
