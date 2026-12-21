"use client";

import { Skeleton } from "@/components/ui/skeleton";
import { useT } from "@/i18n/client";

/** Static fallback shown while the session is resolved (no layout shift vs. the real shells). */
export function ShellSkeleton() {
  const t = useT();
  return (
    <div className="min-h-dvh bg-background" aria-busy="true" aria-live="polite">
      <span className="sr-only">{t("Carregando…")}</span>
      <aside className="fixed inset-y-0 left-0 hidden flex-col gap-3 border-r bg-sidebar p-4 md:flex md:w-[4.5rem] lg:w-64">
        <Skeleton className="mb-4 h-8 w-8 rounded-lg lg:w-28" />
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-10 w-full rounded-xl" />
        ))}
      </aside>
      <div className="sticky top-0 flex h-14 items-center justify-between border-b px-4 md:hidden">
        <Skeleton className="h-7 w-24 rounded-lg" />
        <Skeleton className="size-8 rounded-full" />
      </div>
      <div className="md:pl-[4.5rem] lg:pl-64">
        <PageSkeleton />
      </div>
    </div>
  );
}

/** Generic page body skeleton (title + cards). Use in loading.tsx files. */
export function PageSkeleton() {
  return (
    <div className="mx-auto w-full max-w-6xl space-y-8 px-4 pt-6 pb-28 sm:px-6 md:px-8 md:pt-10">
      <div className="space-y-3">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-8 w-64 max-w-full" />
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>
      <Skeleton className="h-40 w-full rounded-2xl" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-44 rounded-2xl" />
        ))}
      </div>
    </div>
  );
}
