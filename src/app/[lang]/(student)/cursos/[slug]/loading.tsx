import { Skeleton } from "@/components/ui/skeleton";
import { getT } from "@/i18n/server";

export default async function CourseLoading() {
  const t = await getT();
  return (
    <div className="space-y-8" aria-busy="true">
      <span className="sr-only">{t("Carregando curso…")}</span>
      <Skeleton className="h-4 w-40" />
      <div className="space-y-4 rounded-3xl border p-5 sm:p-8">
        <Skeleton className="h-6 w-52" />
        <Skeleton className="h-9 w-3/4" />
        <Skeleton className="h-5 w-2/3" />
        <Skeleton className="h-4 w-80 max-w-full" />
        <Skeleton className="h-11 w-48 rounded-xl" />
      </div>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="space-y-4">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-24 w-full" />
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-48 w-full rounded-2xl" />
          ))}
        </div>
        <Skeleton className="hidden h-56 rounded-2xl lg:block" />
      </div>
    </div>
  );
}
