import { SearchX } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { CourseCard, CourseCardSkeleton } from "@/components/course/course-card";
import { CourseFilters, CourseFiltersSkeleton } from "@/components/course/course-filters";
import { plural } from "@/components/course/labels";
import { EmptyState } from "@/components/layout/empty-state";
import { Stagger, StaggerItem } from "@/components/layout/motion";
import { PageHeader } from "@/components/layout/page-header";
import { buttonVariants } from "@/components/ui/button";
import { requirePageUser } from "@/server/auth/guards";
import { courseFiltersSchema, listCourses, type CourseFilters as Filters } from "@/server/services/catalog";

export const metadata: Metadata = { title: "Cursos" };
export const instant = false;

export default function CursosPage({ searchParams }: PageProps<"/cursos">) {
  return (
    <div className="group/catalog space-y-6">
      <PageHeader
        eyebrow="Catálogo"
        title="Cursos"
        description="Explore todos os cursos das trilhas Flow, Focus e Mastery. Filtre por trilha, nível ou busque por um assunto."
        className="pb-0 md:pb-0"
      />
      <Suspense fallback={<CourseFiltersSkeleton />}>
        <CourseFilters />
      </Suspense>
      <Suspense fallback={<ResultsSkeleton />}>
        <Results searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

function first(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

async function Results({ searchParams }: { searchParams: PageProps<"/cursos">["searchParams"] }) {
  const [{ user }, sp] = await Promise.all([requirePageUser(), searchParams]);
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
        title="Nenhum curso encontrado"
        description={
          filters.q ? (
            <>
              Não encontramos cursos para <strong className="text-foreground">“{filters.q}”</strong>. Tente outro
              termo ou remova os filtros.
            </>
          ) : (
            "Nenhum curso corresponde aos filtros selecionados."
          )
        }
        action={
          filtered ? (
            <Link href="/cursos" className={buttonVariants({ variant: "outline" })}>
              Ver todos os cursos
            </Link>
          ) : undefined
        }
      />
    );
  }

  return (
    <section
      aria-label="Resultados"
      className="space-y-4 transition-opacity duration-200 group-has-[[data-pending]]/catalog:opacity-60"
    >
      <p className="text-sm text-muted-foreground" aria-live="polite">
        {plural(courses.length, "curso", "cursos")}
        {filtered ? " encontrados" : " disponíveis"}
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

function ResultsSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true">
      <span className="sr-only">Carregando cursos…</span>
      <div className="h-4 w-28 rounded skeleton-shimmer" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <CourseCardSkeleton key={i} />
        ))}
      </div>
    </div>
  );
}
