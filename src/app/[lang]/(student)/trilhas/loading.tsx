import { Skeleton } from "@/components/ui/skeleton";
import { getT } from "@/i18n/server";

export default async function TrilhasLoading() {
  const t = await getT();
  return (
    <div className="space-y-8" aria-busy="true">
      <span className="sr-only">{t("Carregando trilhas…")}</span>
      <div className="space-y-3">
        <Skeleton className="h-3 w-20" />
        <Skeleton className="h-9 w-72 max-w-full" />
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>
      {Array.from({ length: 3 }).map((_, i) => (
        <div key={i} className="overflow-hidden rounded-3xl border lg:grid lg:grid-cols-[5fr_7fr]">
          <Skeleton className="h-64 rounded-none" />
          <div className="space-y-4 p-6">
            {Array.from({ length: 3 }).map((_, j) => (
              <div key={j} className="flex gap-3">
                <Skeleton className="size-8 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-3 w-1/3" />
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
