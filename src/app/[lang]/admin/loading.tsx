import { DashboardSkeleton } from "@/components/dashboard/dashboard-skeleton";
import { Skeleton } from "@/components/ui/skeleton";
import { getT } from "@/i18n/server";

export default async function AdminLoading() {
  const t = await getT();
  return (
    <div className="space-y-4 md:space-y-6" aria-busy="true">
      <span className="sr-only">{t("Carregando…")}</span>
      <div className="space-y-3 pb-2">
        <Skeleton className="h-3 w-20" />
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-4 w-72 max-w-full" />
      </div>
      <DashboardSkeleton />
    </div>
  );
}
