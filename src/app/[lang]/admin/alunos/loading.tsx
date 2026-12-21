import { Skeleton } from "@/components/ui/skeleton";
import { getT } from "@/i18n/server";

export default async function AdminStudentsLoading() {
  const t = await getT();
  return (
    <div className="space-y-6" aria-busy="true">
      <span className="sr-only">{t("Carregando alunos…")}</span>
      <div className="space-y-3">
        <Skeleton className="h-3 w-16" />
        <Skeleton className="h-8 w-32" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-[84px] rounded-2xl" />
        ))}
      </div>
      <Skeleton className="h-10 w-full rounded-xl sm:max-w-xs" />
      <div className="overflow-hidden rounded-2xl border bg-card">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 border-b px-4 py-3.5 last:border-b-0 sm:px-5">
            <Skeleton className="size-9 rounded-full" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-3 w-56" />
            </div>
            <div className="hidden text-right sm:block">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="mt-1.5 h-3 w-20" />
            </div>
            <div className="hidden w-28 space-y-1.5 md:block">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-4 w-14" />
            </div>
          </div>
        ))}
        <div className="flex justify-between border-t bg-muted/30 px-5 py-2.5">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-7 w-32 rounded-lg" />
        </div>
      </div>
    </div>
  );
}
