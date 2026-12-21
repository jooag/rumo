/**
 * Stand-in for `next/root-params` (replaced by the Next compiler, throws when
 * imported elsewhere). Tests call services like Route Handlers do: there is no
 * root param, so `lang()` rejects and src/server/i18n/content.ts falls back to
 * the language cookie / Accept-Language (mock next/headers to set them).
 */
export async function lang(): Promise<string> {
  throw new Error("next/root-params is not available outside a page render");
}
