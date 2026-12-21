"use client";

import { CheckCircle2, ChevronLeft, ChevronRight, Loader2, Search, UserX, Users } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

import { EmptyState } from "@/components/layout/empty-state";
import { getTrack } from "@/components/layout/tracks";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLocale, useT } from "@/i18n/client";
import { cn } from "@/lib/utils";

import { formatRelative } from "./format";

/** Client view of the student list (Dates arrive as ISO strings over JSON, Date objects from RSC). */
type LooseDate = Date | string;

export type StudentRow = {
  id: string;
  name: string;
  email: string;
  createdAt: LooseDate;
  enrollments: number;
  completedCourses: number;
  completedLessons: number;
  lastActivityAt: LooseDate | null;
  courses: { courseId: string; title: string; track: string; progressPct: number; completed: boolean }[];
};

type Props = {
  items: StudentRow[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
};

/** "H O" initials with a deterministic hue from the name. */
function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts.at(-1)?.[0] ?? "")).toUpperCase() || "?";
}

export function StudentTable({ items, total, page, pageSize, pageCount }: Props) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [q, setQ] = useState(params.get("q") ?? "");
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);

  const currentQ = params.get("q") ?? "";
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);

  /** Navigates with new search params (server re-renders the filtered page). */
  function update(next: Record<string, string | null>) {
    const sp = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(next)) {
      if (v) sp.set(k, v);
      else sp.delete(k);
    }
    const qs = sp.toString();
    startTransition(() => {
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    });
  }

  function onSearch(value: string) {
    setQ(value);
    if (debounce.current) clearTimeout(debounce.current);
    // Re-rendered server-side, so ?q= is shareable; typed queries reset to page 1.
    debounce.current = setTimeout(() => {
      if ((value.trim() || null) !== (currentQ || null)) update({ q: value.trim() || null, page: null });
    }, 300);
  }

  useEffect(
    () => () => {
      if (debounce.current) clearTimeout(debounce.current);
    },
    [],
  );

  const rows = (
    <ol className="divide-y" aria-busy={pending || undefined}>
      {items.map((s) => (
        <li key={s.id} className="group px-4 py-3.5 transition-colors hover:bg-muted/30 sm:px-5">
          <div className="flex items-center gap-3 sm:gap-4">
            <Avatar className="size-9 rounded-full">
              <AvatarFallback className="bg-muted text-xs font-semibold text-muted-foreground">
                {initials(s.name)}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{s.name}</p>
              <p className="truncate text-xs text-muted-foreground">{s.email}</p>
            </div>
            <div className="hidden shrink-0 text-right sm:block">
              <p className="text-sm font-medium">
                {s.enrollments === 0 ? (
                  <span className="text-muted-foreground">—</span>
                ) : (
                  <>
                    <span className="font-mono tabular-nums">{s.completedCourses}</span>
                    <span className="text-muted-foreground">
                      {" / "}
                      {s.enrollments === 1 ? t("{n} curso", { n: s.enrollments }) : t("{n} cursos", { n: s.enrollments })}
                    </span>
                  </>
                )}
              </p>
              <p className="text-xs text-muted-foreground">
                {s.completedLessons === 1
                  ? t("{n} aula concluída", { n: s.completedLessons })
                  : t("{n} aulas concluídas", { n: s.completedLessons })}
              </p>
            </div>
            <div className="hidden w-28 shrink-0 text-right md:block">
              <p className="text-xs text-muted-foreground">{t("Última atividade")}</p>
              <p className="text-sm">{s.lastActivityAt ? formatRelative(s.lastActivityAt, locale) : t("nunca")}</p>
            </div>
          </div>

          {/* Enrolled courses with per-course progress */}
          {s.courses.length > 0 && (
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5 pl-12 sm:pl-13">
              {s.courses.map((c) => (
                <span
                  key={c.courseId}
                  title={`${c.title} — ${c.progressPct}%`}
                  className={cn(
                    getTrack(c.track).scope,
                    "inline-flex h-6 max-w-56 items-center gap-1.5 rounded-full bg-track-soft pr-2 pl-2.5 text-xs font-medium text-track-strong ring-1 ring-track/20 ring-inset",
                  )}
                >
                  {c.completed ? (
                    <CheckCircle2 className="size-3 shrink-0" aria-hidden="true" />
                  ) : (
                    <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-track" />
                  )}
                  <span className="truncate">{c.title}</span>
                  <span aria-hidden="true" className="font-mono tabular-nums opacity-70">
                    {c.progressPct}%
                  </span>
                </span>
              ))}
            </div>
          )}
        </li>
      ))}
    </ol>
  );

  return (
    <div className="space-y-3" data-pending={pending || undefined}>
      <div className="relative w-full sm:max-w-xs">
        <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <Input
          type="search"
          value={q}
          onChange={(e) => onSearch(e.target.value)}
          placeholder={t("Buscar por nome ou e-mail…")}
          aria-label={t("Buscar aluno")}
          maxLength={100}
          className="h-10 rounded-xl bg-card pr-10 pl-9 shadow-soft"
        />
        {pending ? (
          <Loader2
            className="absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin text-muted-foreground"
            aria-label={t("Carregando")}
          />
        ) : (
          q && (
            <button
              type="button"
              onClick={() => onSearch("")}
              className="absolute top-1/2 right-2 flex size-6 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
              aria-label={t("Limpar busca")}
            >
              ×
            </button>
          )
        )}
      </div>

      <div
        className={cn(
          "overflow-hidden rounded-2xl border bg-card shadow-soft transition-opacity duration-200",
          pending && "opacity-60",
        )}
      >
        {rows}
        <div className="flex flex-col items-center justify-between gap-2 border-t bg-muted/30 px-4 py-2.5 text-xs text-muted-foreground sm:flex-row sm:px-5">
          <p aria-live="polite">
            {total === 0
              ? t("Nenhum aluno")
              : currentQ
                ? total === 1
                  ? t("{from}–{to} de {total} aluno para “{q}”", { from, to, total, q: currentQ })
                  : t("{from}–{to} de {total} alunos para “{q}”", { from, to, total, q: currentQ })
                : total === 1
                  ? t("{from}–{to} de {total} aluno", { from, to, total })
                  : t("{from}–{to} de {total} alunos", { from, to, total })}
          </p>
          <nav aria-label={t("Paginação")} className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={t("Página anterior")}
              disabled={page <= 1 || pending}
              onClick={() => update({ page: String(page - 1) })}
            >
              <ChevronLeft aria-hidden="true" />
            </Button>
            <span className="px-1 font-mono tabular-nums">
              {page} / {pageCount}
            </span>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={t("Próxima página")}
              disabled={page >= pageCount || pending}
              onClick={() => update({ page: String(page + 1) })}
            >
              <ChevronRight aria-hidden="true" />
            </Button>
          </nav>
        </div>
      </div>
    </div>
  );
}

/** Empty states for the student directory. */
export function StudentsEmpty({ filtered }: { filtered: boolean }) {
  const t = useT();
  return (
    <EmptyState
      icon={filtered ? UserX : Users}
      title={filtered ? t("Nenhum aluno encontrado") : t("Nenhum aluno ainda")}
      description={
        filtered
          ? t("Ajuste a busca por nome ou e-mail para ver outros alunos.")
          : t("Alunos aparecem aqui assim que se cadastram na plataforma.")
      }
    />
  );
}
