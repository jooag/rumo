import { Skeleton } from "@/components/ui/skeleton";
import { getT } from "@/i18n/server";

export default async function StudentLoading() {
  const t = await getT();
  return (
    <div className="space-y-8" aria-busy="true">
      <span className="sr-only">{t("Carregando…")}</span>
      <div className="space-y-3">
        <Skeleton className="h-3 w-16" />
        <Skeleton className="h-8 w-60 max-w-full" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      <Skeleton className="h-44 w-full rounded-3xl" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-52 rounded-2xl" />
        ))}
      </div>
    </div>
  );
}
