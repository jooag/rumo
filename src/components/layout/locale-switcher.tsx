"use client";

import { Languages } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useLocale, useT } from "@/i18n/client";
import { LOCALE_COOKIE, type Locale } from "@/i18n/config";
import { cn } from "@/lib/utils";

/** Sets the language cookie and reloads: server-rendered text and cached client state both follow. */
export function setLocale(next: Locale) {
  document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
  window.location.reload();
}

/** Compact PT/EN toggle (auth header, shells). */
export function LocaleToggle({ className }: { className?: string }) {
  const locale = useLocale();
  const t = useT();
  const next: Locale = locale === "pt" ? "en" : "pt";
  return (
    <Button
      variant="ghost"
      size="sm"
      className={cn("gap-1.5 rounded-full font-mono text-xs", className)}
      onClick={() => setLocale(next)}
      aria-label={t("Mudar idioma para inglês")}
      lang={next === "en" ? "en" : "pt-BR"}
    >
      <Languages className="size-4" aria-hidden="true" />
      {next === "en" ? "EN" : "PT"}
    </Button>
  );
}

/** Segmented picker for the profile page. */
export function LocalePicker() {
  const locale = useLocale();
  const options: { value: Locale; label: string }[] = [
    { value: "pt", label: "Português" },
    { value: "en", label: "English" },
  ];
  return (
    <div role="radiogroup" aria-label="Idioma / Language" className="grid w-full max-w-64 grid-cols-2 gap-1 rounded-xl bg-muted p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={locale === o.value}
          lang={o.value === "en" ? "en" : "pt-BR"}
          onClick={() => o.value !== locale && setLocale(o.value)}
          className={cn(
            "flex h-9 items-center justify-center rounded-lg text-sm font-medium transition-colors",
            locale === o.value ? "bg-background text-foreground shadow-soft" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
