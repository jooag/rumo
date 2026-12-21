import { ArrowLeft, ArrowRight } from "lucide-react";
import Link from "next/link";

import { cn } from "@/lib/utils";

type NavItem = { id: string; title: string } | null;

export function LessonNav({ courseSlug, prev, next }: { courseSlug: string; prev: NavItem; next: NavItem }) {
  const card =
    "group flex min-w-0 flex-1 flex-col gap-1 rounded-2xl border bg-card p-4 shadow-soft transition-all hover:-translate-y-0.5 hover:shadow-lifted";
  return (
    <nav aria-label="Navegação entre aulas" className="flex flex-col gap-3 sm:flex-row">
      {prev ? (
        <Link href={`/cursos/${courseSlug}/aulas/${prev.id}`} className={card}>
          <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
            <ArrowLeft className="size-3.5 transition-transform group-hover:-translate-x-0.5" aria-hidden="true" />
            Aula anterior
          </span>
          <span className="truncate text-sm font-semibold">{prev.title}</span>
        </Link>
      ) : (
        <span className="hidden flex-1 sm:block" />
      )}
      {next ? (
        <Link href={`/cursos/${courseSlug}/aulas/${next.id}`} className={cn(card, "sm:items-end sm:text-right")}>
          <span className="inline-flex items-center gap-1 text-xs font-medium text-track-strong">
            Próxima aula
            <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </span>
          <span className="max-w-full truncate text-sm font-semibold">{next.title}</span>
        </Link>
      ) : (
        <Link href={`/cursos/${courseSlug}`} className={cn(card, "sm:items-end sm:text-right")}>
          <span className="inline-flex items-center gap-1 text-xs font-medium text-track-strong">
            Fim do curso
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </span>
          <span className="text-sm font-semibold">Voltar para a visão geral</span>
        </Link>
      )}
    </nav>
  );
}
