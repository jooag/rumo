"use client";

import { Loader2, Search, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

import { TRACK_ORDER, TRACKS } from "@/components/layout/tracks";
import { useT } from "@/i18n/client";
import { cn } from "@/lib/utils";

import { levelLabel, LEVELS } from "./labels";

/**
 * Catalog filters, stored in the URL (?q=&track=&level=) so results are
 * shareable and rendered on the server. Navigation runs in a transition so
 * the current results stay visible (dimmed) while the next ones load.
 */
export function CourseFilters() {
  const t = useT();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [q, setQ] = useState(params.get("q") ?? "");
  const track = params.get("track");
  const level = params.get("level");
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);

  function update(next: Record<string, string | null>) {
    const sp = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(next)) {
      if (v) sp.set(k, v);
      else sp.delete(k);
    }
    const qs = sp.toString();
    startTransition(() => {
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    });
  }

  useEffect(() => () => {
    if (debounce.current) clearTimeout(debounce.current);
  }, []);

  function onSearch(value: string) {
    setQ(value);
    if (debounce.current) clearTimeout(debounce.current);
    debounce.current = setTimeout(() => update({ q: value.trim() || null }), 300);
  }

  const hasFilters = Boolean(params.get("q") || track || level);

  return (
    <div className="space-y-3" data-pending={pending || undefined}>
      <div className="relative">
        <Search
          className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <input
          type="search"
          value={q}
          onChange={(e) => onSearch(e.target.value)}
          placeholder={t("Buscar cursos por título ou assunto…")}
          aria-label={t("Buscar cursos")}
          maxLength={100}
          className="h-11 w-full rounded-xl border bg-card pr-10 pl-10 text-sm shadow-soft transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40 [&::-webkit-search-cancel-button]:hidden"
        />
        {pending ? (
          <Loader2
            className="absolute top-1/2 right-3.5 size-4 -translate-y-1/2 animate-spin text-muted-foreground"
            aria-label={t("Carregando")}
          />
        ) : (
          q && (
            <button
              type="button"
              onClick={() => onSearch("")}
              className="absolute top-1/2 right-2 flex size-7 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
              aria-label={t("Limpar busca")}
            >
              <X className="size-4" />
            </button>
          )
        )}
      </div>

      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0 [&::-webkit-scrollbar]:hidden">
        <div role="group" aria-label={t("Filtrar por trilha")} className="flex shrink-0 gap-2">
          {TRACK_ORDER.map((slug) => {
            const meta = TRACKS[slug];
            const Icon = meta.icon;
            const active = track === slug;
            return (
              <button
                key={slug}
                type="button"
                aria-pressed={active}
                onClick={() => update({ track: active ? null : slug })}
                className={cn(
                  meta.scope,
                  "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition-all",
                  active
                    ? "border-transparent bg-track-gradient text-white shadow-glow"
                    : "bg-card text-muted-foreground hover:border-track/40 hover:text-track-strong",
                )}
              >
                <Icon className="size-3.5" aria-hidden="true" />
                {meta.name}
              </button>
            );
          })}
        </div>
        <span aria-hidden="true" className="mx-1 my-2 w-px shrink-0 bg-border" />
        <div role="group" aria-label={t("Filtrar por nível")} className="flex shrink-0 gap-2">
          {LEVELS.map((lv) => {
            const active = level === lv;
            return (
              <button
                key={lv}
                type="button"
                aria-pressed={active}
                onClick={() => update({ level: active ? null : lv })}
                className={cn(
                  "inline-flex h-9 shrink-0 items-center rounded-full border px-3.5 text-sm font-medium transition-colors",
                  active
                    ? "border-transparent bg-foreground text-background"
                    : "bg-card text-muted-foreground hover:text-foreground",
                )}
              >
                {levelLabel(t, lv)}
              </button>
            );
          })}
        </div>
        {hasFilters && (
          <button
            type="button"
            onClick={() => {
              setQ("");
              update({ q: null, track: null, level: null });
            }}
            className="inline-flex h-9 shrink-0 items-center gap-1 rounded-full px-3 text-sm font-medium text-muted-foreground hover:text-foreground"
          >
            <X className="size-3.5" aria-hidden="true" />
            {t("Limpar")}
          </button>
        )}
      </div>
    </div>
  );
}

export function CourseFiltersSkeleton() {
  return (
    <div className="space-y-3" aria-hidden="true">
      <div className="h-11 w-full rounded-xl skeleton-shimmer" />
      <div className="flex gap-2">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-9 w-24 rounded-full skeleton-shimmer" />
        ))}
      </div>
    </div>
  );
}
