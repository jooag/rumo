import { SearchX } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { CourseCard, CourseCardSkeleton } from "@/components/course/course-card";
import { CourseFilters, CourseFiltersSkeleton } from "@/components/course/course-filters";
import { EmptyState } from "@/components/layout/empty-state";
import { Stagger, StaggerItem } from "@/components/layout/motion";
import { PageHeader } from "@/components/layout/page-header";
import { buttonVariants } from "@/components/ui/button";
import { getT } from "@/i18n/server";
import { requirePageUser } from "@/server/auth/guards";
import { courseFiltersSchema, listCourses, type CourseFilters as Filters } from "@/server/services/catalog";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("Cursos") };
}
export const instant = false;

export default async function CursosPage({ searchParams }: PageProps<"/[lang]/cursos">) {
  const t = await getT();
  return (
    <div className="group/catalog space-y-6">
      <PageHeader
        eyebrow={t("Catálogo")}
        title={t("Cursos")}
        description={t(
          "Explore todos os cursos das trilhas Flow, Focus e Mastery. Filtre por trilha, nível ou busque por um assunto.",
        )}
        className="pb-0 md:pb-0"
      />
      <Suspense fallback={<CourseFiltersSkeleton />}>
        <CourseFilters />
      </Suspense>
      <Suspense fallback={<ResultsSkeleton label={t("Carregando cursos…")} />}>
        <Results searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

function first(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

async function Results({ searchParams }: { searchParams: PageProps<"/[lang]/cursos">["searchParams"] }) {
  const [{ user }, sp, t] = await Promise.all([requirePageUser(), searchParams, getT()]);
  const parsed = courseFiltersSchema.safeParse({
    q: first(sp.q)?.slice(0, 100),
    track: first(sp.track),
    level: first(sp.level),
  });
  const filters: Filters = parsed.success ? parsed.data : { q: undefined };
  const courses = await listCourses(user.id, filters);
  const filtered = Boolean(filters.q || filters.track || filters.level);

  if (courses.length === 0) {
    return (
      <EmptyState
        icon={SearchX}
        title={t("Nenhum curso encontrado")}
        description={
          filters.q ? (
            <>
              {t("Não encontramos cursos para")} <strong className="text-foreground">“{filters.q}”</strong>.{" "}
              {t("Tente outro termo ou remova os filtros.")}
            </>
          ) : (
            t("Nenhum curso corresponde aos filtros selecionados.")
          )
        }
        action={
          filtered ? (
            <Link href="/cursos" className={buttonVariants({ variant: "outline" })}>
              {t("Ver todos os cursos")}
            </Link>
          ) : undefined
        }
      />
    );
  }

  return (
    <section
      aria-label={t("Resultados")}
      className="space-y-4 transition-opacity duration-200 group-has-[[data-pending]]/catalog:opacity-60"
    >
      <p className="text-sm text-muted-foreground" aria-live="polite">
        {filtered
          ? courses.length === 1
            ? t("{n} curso encontrado", { n: courses.length })
            : t("{n} cursos encontrados", { n: courses.length })
          : courses.length === 1
            ? t("{n} curso disponível", { n: courses.length })
            : t("{n} cursos disponíveis", { n: courses.length })}
      </p>
      <Stagger className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" stagger={0.05}>
        {courses.map((c) => (
          <StaggerItem key={c.id}>
            <CourseCard course={c} />
          </StaggerItem>
        ))}
      </Stagger>
    </section>
  );
}

function ResultsSkeleton({ label }: { label: string }) {
  return (
    <div className="space-y-4" aria-busy="true">
      <span className="sr-only">{label}</span>
      <div className="h-4 w-28 rounded skeleton-shimmer" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <CourseCardSkeleton key={i} />
        ))}
      </div>
    </div>
  );
}
