import { Skeleton } from "@/components/ui/skeleton";
import { getT } from "@/i18n/server";

/** Mirrors the dashboard grid so the layout doesn't jump when data arrives. */
export async function DashboardSkeleton() {
  const t = await getT();
  return (
    <div className="space-y-4 md:space-y-6" aria-busy="true">
      <span className="sr-only">{t("Carregando métricas…")}</span>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Skeleton className="h-9 w-64 rounded-xl" />
        <Skeleton className="h-9 w-48 rounded-lg" />
      </div>
      <div className="grid grid-cols-2 gap-3 md:gap-4 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="space-y-3 rounded-2xl border bg-card p-4 md:p-5">
            <div className="flex items-center justify-between">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="size-8 rounded-xl" />
            </div>
            <Skeleton className="h-8 w-20" />
            <Skeleton className="h-3 w-36" />
          </div>
        ))}
      </div>
      <div className="grid gap-4 md:gap-6 lg:grid-cols-5">
        <div className="space-y-4 rounded-2xl border bg-card p-5 lg:col-span-3">
          <Skeleton className="h-4 w-48" />
          <Skeleton className="h-60 w-full rounded-xl" />
        </div>
        <div className="space-y-4 rounded-2xl border bg-card p-5 lg:col-span-2">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="mx-auto size-44 rounded-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      </div>
      <div className="space-y-3 rounded-2xl border bg-card p-5">
        <Skeleton className="h-4 w-52" />
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="flex items-center gap-4">
            <Skeleton className="h-4 flex-1" />
            <Skeleton className="h-4 w-24" />
          </div>
        ))}
      </div>
    </div>
  );
}
