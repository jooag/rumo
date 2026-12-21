import { Skeleton } from "@/components/ui/skeleton";
import { getT } from "@/i18n/server";

export default async function LessonLoading() {
  const t = await getT();
  return (
    <div className="lg:grid lg:grid-cols-[272px_minmax(0,1fr)] lg:gap-10" aria-busy="true">
      <span className="sr-only">{t("Carregando aula…")}</span>
      <Skeleton className="hidden h-[70dvh] rounded-2xl lg:block" />
      <div className="space-y-6">
        <Skeleton className="h-4 w-48" />
        <Skeleton className="h-3 w-40" />
        <Skeleton className="h-9 w-3/4" />
        <Skeleton className="h-4 w-56" />
        <Skeleton className="aspect-video w-full rounded-2xl" />
        <div className="space-y-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-4" style={{ width: `${70 + ((i * 13) % 30)}%` }} />
          ))}
        </div>
      </div>
    </div>
  );
}
