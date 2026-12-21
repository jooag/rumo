import { Activity, CalendarCheck, GraduationCap, Users } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";

import { StudentTable, StudentsEmpty } from "@/components/admin/student-table";
import { Stagger, StaggerItem } from "@/components/layout/motion";
import { PageHeader } from "@/components/layout/page-header";
import { formatInt } from "@/i18n/format";
import { getLocale, getT } from "@/i18n/server";
import { requirePageRole } from "@/server/auth/guards";
import { listStudents } from "@/server/services/admin-students";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("Alunos") };
}
// Behind the auth-gated (blocking) admin layout.
export const instant = false;

const PAGE_SIZE = 20;

export default async function AdminStudentsPage({ searchParams }: PageProps<"/[lang]/admin/alunos">) {
  const t = await getT();
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={t("Gestão")}
        title={t("Alunos")}
        description={t("Acompanhe quem está estudando: matrículas, progresso e última atividade.")}
        className="pb-0 md:pb-2"
      />
      <Suspense fallback={<StudentsSkeleton />}>
        <StudentsContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function StudentsContent({ searchParams }: { searchParams: PageProps<"/[lang]/admin/alunos">["searchParams"] }) {
  // Defense in depth: the layout already gates /admin, but every reader re-checks.
  await requirePageRole("admin");

  const sp = await searchParams;
  const q = (Array.isArray(sp.q) ? sp.q[0] : sp.q)?.trim().slice(0, 100) ?? "";
  const rawPage = Number.parseInt(Array.isArray(sp.page) ? sp.page[0] ?? "" : sp.page ?? "", 10);
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? rawPage : 1;

  // Server component → service directly (same query the API exposes, no HTTP hop).
  const [data, t, locale] = await Promise.all([listStudents({ q, page, pageSize: PAGE_SIZE }), getT(), getLocale()]);
  const { stats, items, total, pageCount } = data;
  const filtered = q.length > 0;

  const tiles = [
    { label: t("Alunos"), value: stats.students, icon: Users },
    { label: t("Ativos (7 dias)"), value: stats.active7d, icon: Activity },
    // Not in the precomputed stats: summed over the current page's rows.
    { label: t("Cursos concluídos (página)"), value: items.reduce((n, s) => n + s.completedCourses, 0), icon: GraduationCap },
    { label: t("Sem matrícula"), value: stats.withoutEnrollment, icon: CalendarCheck },
  ];

  return (
    <div className="space-y-6">
      <Stagger className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
        {tiles.map(({ label, value, icon: Icon }) => (
          <StaggerItem key={label} className="rounded-2xl border bg-card p-4 shadow-soft">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-muted-foreground">{label}</p>
              <Icon className="size-4 text-muted-foreground" aria-hidden="true" />
            </div>
            <p className="mt-2 font-mono text-2xl font-semibold tracking-tight tabular-nums">
              {formatInt(locale, value)}
            </p>
          </StaggerItem>
        ))}
      </Stagger>

      {total === 0 ? (
        <StudentsEmpty filtered={filtered} />
      ) : (
        <StudentTable
          items={items}
          total={total}
          page={page}
          pageSize={PAGE_SIZE}
          pageCount={pageCount}
        />
      )}
    </div>
  );
}

async function StudentsSkeleton() {
  const t = await getT();
  return (
    <div className="space-y-6" aria-busy="true">
      <span className="sr-only">{t("Carregando alunos…")}</span>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-[84px] rounded-2xl skeleton-shimmer" />
        ))}
      </div>
      <div className="h-10 w-full rounded-xl skeleton-shimmer sm:max-w-xs" />
      <div className="overflow-hidden rounded-2xl border bg-card">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 border-b px-5 py-4 last:border-b-0">
            <div className="size-9 rounded-full skeleton-shimmer" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-40 rounded skeleton-shimmer" />
              <div className="h-3 w-56 rounded skeleton-shimmer" />
            </div>
            <div className="h-4 w-20 rounded skeleton-shimmer" />
          </div>
        ))}
      </div>
    </div>
  );
}
