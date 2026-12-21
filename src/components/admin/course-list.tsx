"use client";

import {
  BookOpen,
  Clock3,
  Eye,
  EyeOff,
  Layers,
  MoreHorizontal,
  PencilLine,
  Search,
  SearchX,
  Trash2,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";

import { EmptyState } from "@/components/layout/empty-state";
import { Stagger, StaggerItem } from "@/components/layout/motion";
import { TrackBadge } from "@/components/layout/track-badge";
import { getTrack, TRACK_ORDER, type TrackSlug } from "@/components/layout/tracks";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { useLocale, useT } from "@/i18n/client";
import { LEVEL_LABELS } from "@/lib/admin-schemas";
import { cn } from "@/lib/utils";

import { adminApi } from "./api";
import { ConfirmDialog } from "./confirm-dialog";
import { formatDuration, formatRelative } from "./format";
import { NewCourseDialog } from "./new-course-dialog";
import { StatusBadge } from "./status-badge";

export type CourseListItem = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  level: keyof typeof LEVEL_LABELS;
  status: "draft" | "published";
  track: string;
  modules: number;
  lessons: number;
  durationMin: number;
  enrollments: number;
  completions: number;
  updatedAt: Date | string;
};

type StatusFilter = "all" | "published" | "draft";

const TRACK_DOT: Record<TrackSlug, string> = { flow: "bg-flow", focus: "bg-focus", mastery: "bg-mastery" };

const normalize = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-medium whitespace-nowrap ring-1 transition-colors ring-inset",
        active
          ? "bg-foreground text-background ring-foreground"
          : "bg-card text-muted-foreground ring-border hover:bg-muted hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}

export function CourseList({ courses }: { courses: CourseListItem[] }) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [q, setQ] = useState("");
  const [track, setTrack] = useState<TrackSlug | "all">("all");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [toDelete, setToDelete] = useState<CourseListItem | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const term = normalize(q.trim());
    return courses.filter(
      (c) =>
        (track === "all" || c.track === track) &&
        (status === "all" || c.status === status) &&
        (!term || normalize(`${c.title} ${c.summary}`).includes(term)),
    );
  }, [courses, q, track, status]);

  const counts = useMemo(
    () => ({
      all: courses.length,
      published: courses.filter((c) => c.status === "published").length,
      draft: courses.filter((c) => c.status === "draft").length,
    }),
    [courses],
  );

  const refresh = () => startTransition(() => router.refresh());

  async function togglePublish(c: CourseListItem) {
    setBusyId(c.id);
    const next = c.status === "published" ? "draft" : "published";
    try {
      await adminApi(`/courses/${c.id}`, { method: "PATCH", body: { status: next } });
      toast.success(next === "published" ? t("Curso publicado") : t("Curso despublicado"), {
        description:
          next === "published" ? t("Já aparece no catálogo dos alunos.") : t("Saiu do catálogo; matrículas são mantidas."),
      });
      refresh();
    } catch (err) {
      toast.error(t((err as Error).message));
    } finally {
      setBusyId(null);
    }
  }

  async function remove(c: CourseListItem) {
    try {
      await adminApi(`/courses/${c.id}?confirm=${encodeURIComponent(c.slug)}`, { method: "DELETE" });
      toast.success(t("Curso excluído"));
      refresh();
    } catch (err) {
      toast.error(t((err as Error).message));
      throw err;
    }
  }

  const actions = (c: CourseListItem) => (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant="ghost" size="icon-sm" aria-label={t("Ações para {title}", { title: c.title })} disabled={busyId === c.id} />}
      >
        <MoreHorizontal aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem render={<Link href={`/admin/cursos/${c.id}`} />}>
          <PencilLine aria-hidden="true" /> {t("Editar")}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => togglePublish(c)}>
          {c.status === "published" ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
          {c.status === "published" ? t("Despublicar") : t("Publicar")}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onClick={() => setToDelete(c)}>
          <Trash2 aria-hidden="true" /> {t("Excluir")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative w-full lg:max-w-xs">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t("Buscar curso…")}
            aria-label={t("Buscar curso")}
            className="h-10 rounded-xl bg-card pl-9 shadow-soft"
          />
        </div>
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0 sm:pb-0">
          <div role="group" aria-label={t("Filtrar por trilha")} className="flex gap-2">
            <Chip active={track === "all"} onClick={() => setTrack("all")}>
              {t("Todas as trilhas")}
            </Chip>
            {TRACK_ORDER.map((slug) => (
              <Chip key={slug} active={track === slug} onClick={() => setTrack(slug)}>
                <span aria-hidden="true" className={cn("size-2 rounded-full", TRACK_DOT[slug])} />
                {getTrack(slug).name}
              </Chip>
            ))}
          </div>
          <span aria-hidden="true" className="mx-1 hidden w-px self-stretch bg-border sm:block" />
          <div role="group" aria-label={t("Filtrar por status")} className="flex gap-2">
            <Chip active={status === "all"} onClick={() => setStatus("all")}>
              {t("Todos")} · {counts.all}
            </Chip>
            <Chip active={status === "published"} onClick={() => setStatus("published")}>
              {t("Publicados")} · {counts.published}
            </Chip>
            <Chip active={status === "draft"} onClick={() => setStatus("draft")}>
              {t("Rascunhos")} · {counts.draft}
            </Chip>
          </div>
        </div>
      </div>

      {courses.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title={t("Nenhum curso ainda")}
          description={t("Crie o primeiro curso, monte os módulos e publique quando estiver pronto.")}
          action={<NewCourseDialog />}
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={SearchX}
          title={t("Nenhum curso encontrado")}
          description={t("Ajuste a busca ou os filtros para ver outros cursos.")}
          action={
            <Button
              variant="outline"
              onClick={() => {
                setQ("");
                setTrack("all");
                setStatus("all");
              }}
            >
              {t("Limpar filtros")}
            </Button>
          }
        />
      ) : (
        <>
          {/* Mobile / tablet: cards */}
          <Stagger className="grid gap-3 sm:grid-cols-2 lg:hidden" stagger={0.04}>
            {filtered.map((c) => (
              <StaggerItem
                key={c.id}
                className={cn(getTrack(c.track).scope, "relative overflow-hidden rounded-2xl border bg-card p-4 shadow-soft")}
              >
                <div aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-track-gradient" />
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <TrackBadge track={getTrack(c.track).slug} />
                    <StatusBadge status={c.status} />
                  </div>
                  {/* relative: keeps the menu above the card's stretched-link overlay */}
                  <div className="relative">{actions(c)}</div>
                </div>
                <Link
                  href={`/admin/cursos/${c.id}`}
                  className="mt-3 block rounded-md text-base font-semibold leading-snug outline-none after:absolute after:inset-0 focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  {c.title}
                </Link>
                <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{c.summary || t("Sem resumo.")}</p>
                <dl className="mt-4 grid grid-cols-3 gap-2 border-t pt-3 text-xs text-muted-foreground">
                  <div className="flex items-center gap-1.5">
                    <Layers className="size-3.5" aria-hidden="true" />
                    <dt className="sr-only">{t("Aulas")}</dt>
                    <dd>{c.lessons === 1 ? t("{n} aula", { n: c.lessons }) : t("{n} aulas", { n: c.lessons })}</dd>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Users className="size-3.5" aria-hidden="true" />
                    <dt className="sr-only">{t("Matrículas")}</dt>
                    <dd>{c.enrollments}</dd>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Clock3 className="size-3.5" aria-hidden="true" />
                    <dt className="sr-only">{t("Duração")}</dt>
                    <dd>{formatDuration(c.durationMin)}</dd>
                  </div>
                </dl>
              </StaggerItem>
            ))}
          </Stagger>

          {/* Desktop: table */}
          <div className="hidden overflow-hidden rounded-2xl border bg-card shadow-soft lg:block">
            <table className="w-full text-sm">
              <caption className="sr-only">{t("Cursos")}</caption>
              <thead className="border-b bg-muted/40 text-xs text-muted-foreground">
                <tr>
                  <th scope="col" className="px-5 py-3 text-left font-medium">{t("Curso")}</th>
                  <th scope="col" className="px-3 py-3 text-left font-medium">{t("Trilha")}</th>
                  <th scope="col" className="px-3 py-3 text-left font-medium">{t("Status")}</th>
                  <th scope="col" className="px-3 py-3 text-right font-medium">{t("Aulas")}</th>
                  <th scope="col" className="px-3 py-3 text-right font-medium">{t("Matrículas")}</th>
                  <th scope="col" className="px-3 py-3 text-right font-medium">{t("Conclusão")}</th>
                  <th scope="col" className="px-3 py-3 text-left font-medium">{t("Atualizado")}</th>
                  <th scope="col" className="w-12 px-3 py-3"><span className="sr-only">{t("Ações")}</span></th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {filtered.map((c) => {
                  const rate = c.enrollments ? Math.round((c.completions / c.enrollments) * 100) : null;
                  return (
                    <tr key={c.id} className={cn(getTrack(c.track).scope, "group transition-colors hover:bg-muted/40")}>
                      <td className="max-w-0 px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <span aria-hidden="true" className="h-9 w-1 shrink-0 rounded-full bg-track-gradient" />
                          <div className="min-w-0">
                            <Link
                              href={`/admin/cursos/${c.id}`}
                              className="block truncate font-medium outline-none hover:underline focus-visible:underline"
                            >
                              {c.title}
                            </Link>
                            <p className="truncate text-xs text-muted-foreground">
                              {t(LEVEL_LABELS[c.level])} ·{" "}
                              {c.modules === 1 ? t("{n} módulo", { n: c.modules }) : t("{n} módulos", { n: c.modules })} ·{" "}
                              {formatDuration(c.durationMin)}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3.5">
                        <TrackBadge track={getTrack(c.track).slug} />
                      </td>
                      <td className="px-3 py-3.5">
                        <StatusBadge status={c.status} />
                      </td>
                      <td className="px-3 py-3.5 text-right font-mono tabular-nums">{c.lessons}</td>
                      <td className="px-3 py-3.5 text-right font-mono tabular-nums">{c.enrollments}</td>
                      <td className="px-3 py-3.5 text-right">
                        {rate === null ? (
                          <span className="text-muted-foreground">—</span>
                        ) : (
                          <div className="ml-auto flex w-24 items-center justify-end gap-2">
                            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-track-soft">
                              <div className="h-full rounded-full bg-track" style={{ width: `${rate}%` }} />
                            </div>
                            <span className="w-8 font-mono text-xs tabular-nums">{rate}%</span>
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-3.5 text-xs whitespace-nowrap text-muted-foreground">
                        {formatRelative(c.updatedAt, locale)}
                      </td>
                      <td className="px-3 py-3.5 text-right">{actions(c)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-muted-foreground" aria-live="polite">
            {courses.length === 1
              ? t("Mostrando {n} de {total} curso.", { n: filtered.length, total: courses.length })
              : t("Mostrando {n} de {total} cursos.", { n: filtered.length, total: courses.length })}
          </p>
        </>
      )}

      <ConfirmDialog
        open={toDelete !== null}
        onOpenChange={(o) => !o && setToDelete(null)}
        title={t("Excluir curso?")}
        description={
          toDelete && (
            <p>
              <strong className="text-foreground">{toDelete.title}</strong>{" "}
              {toDelete.enrollments === 1
                ? t("será excluído com todos os módulos, aulas, {n} matrícula e o progresso dos alunos. Essa ação não pode ser desfeita.", { n: toDelete.enrollments })
                : t("será excluído com todos os módulos, aulas, {n} matrículas e o progresso dos alunos. Essa ação não pode ser desfeita.", { n: toDelete.enrollments })}
            </p>
          )
        }
        confirmText={toDelete?.slug}
        confirmLabel={t("Excluir curso")}
        onConfirm={() => remove(toDelete!)}
      />
    </div>
  );
}

