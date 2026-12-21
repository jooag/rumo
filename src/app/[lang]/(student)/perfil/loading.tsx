import { Skeleton } from "@/components/ui/skeleton";
import { getT } from "@/i18n/server";

export default async function PerfilLoading() {
  const t = await getT();
  return (
    <div className="space-y-8" aria-busy="true">
      <span className="sr-only">{t("Carregando perfil…")}</span>
      <div className="space-y-3">
        <Skeleton className="h-3 w-16" />
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-4 w-72 max-w-full" />
      </div>
      <div className="space-y-5 rounded-3xl border p-5 sm:p-7">
        <div className="flex items-center gap-5">
          <Skeleton className="size-16 rounded-full sm:size-20" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-6 w-44" />
            <Skeleton className="h-4 w-56" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 border-t pt-6 sm:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-16 rounded-xl" />
          ))}
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-20 rounded-2xl" />
        ))}
      </div>
    </div>
  );
}
