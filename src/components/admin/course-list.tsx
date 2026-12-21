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
import { LEVEL_LABELS } from "@/lib/admin-schemas";
import { cn } from "@/lib/utils";

import { adminApi } from "./api";
import { ConfirmDialog } from "./confirm-dialog";
import { formatDuration, formatRelative, plural } from "./format";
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
      toast.success(next === "published" ? "Curso publicado" : "Curso despublicado", {
        description:
          next === "published" ? "Já aparece no catálogo dos alunos." : "Saiu do catálogo; matrículas são mantidas.",
      });
      refresh();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusyId(null);
    }
  }

  async function remove(c: CourseListItem) {
    try {
      await adminApi(`/courses/${c.id}?confirm=${encodeURIComponent(c.slug)}`, { method: "DELETE" });
      toast.success("Curso excluído");
      refresh();
    } catch (err) {
      toast.error((err as Error).message);
      throw err;
    }
  }

  const actions = (c: CourseListItem) => (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant="ghost" size="icon-sm" aria-label={`Ações para ${c.title}`} disabled={busyId === c.id} />}
      >
        <MoreHorizontal aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem render={<Link href={`/admin/cursos/${c.id}`} />}>
          <PencilLine aria-hidden="true" /> Editar
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => togglePublish(c)}>
          {c.status === "published" ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
          {c.status === "published" ? "Despublicar" : "Publicar"}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onClick={() => setToDelete(c)}>
          <Trash2 aria-hidden="true" /> Excluir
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
            placeholder="Buscar curso…"
            aria-label="Buscar curso"
            className="h-10 rounded-xl bg-card pl-9 shadow-soft"
          />
        </div>
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0 sm:pb-0">
          <div role="group" aria-label="Filtrar por trilha" className="flex gap-2">
            <Chip active={track === "all"} onClick={() => setTrack("all")}>
              Todas as trilhas
            </Chip>
            {TRACK_ORDER.map((t) => (
              <Chip key={t} active={track === t} onClick={() => setTrack(t)}>
                <span aria-hidden="true" className={cn("size-2 rounded-full", TRACK_DOT[t])} />
                {getTrack(t).name}
              </Chip>
            ))}
          </div>
          <span aria-hidden="true" className="mx-1 hidden w-px self-stretch bg-border sm:block" />
          <div role="group" aria-label="Filtrar por status" className="flex gap-2">
            <Chip active={status === "all"} onClick={() => setStatus("all")}>
              Todos · {counts.all}
            </Chip>
            <Chip active={status === "published"} onClick={() => setStatus("published")}>
              Publicados · {counts.published}
            </Chip>
            <Chip active={status === "draft"} onClick={() => setStatus("draft")}>
              Rascunhos · {counts.draft}
            </Chip>
          </div>
        </div>
      </div>

      {courses.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="Nenhum curso ainda"
          description="Crie o primeiro curso, monte os módulos e publique quando estiver pronto."
          action={<NewCourseDialog />}
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={SearchX}
          title="Nenhum curso encontrado"
          description="Ajuste a busca ou os filtros para ver outros cursos."
          action={
            <Button
              variant="outline"
              onClick={() => {
                setQ("");
                setTrack("all");
                setStatus("all");
              }}
            >
              Limpar filtros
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
                <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{c.summary || "Sem resumo."}</p>
                <dl className="mt-4 grid grid-cols-3 gap-2 border-t pt-3 text-xs text-muted-foreground">
                  <div className="flex items-center gap-1.5">
                    <Layers className="size-3.5" aria-hidden="true" />
                    <dt className="sr-only">Aulas</dt>
                    <dd>{plural(c.lessons, "aula", "aulas")}</dd>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Users className="size-3.5" aria-hidden="true" />
                    <dt className="sr-only">Matrículas</dt>
                    <dd>{c.enrollments}</dd>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Clock3 className="size-3.5" aria-hidden="true" />
                    <dt className="sr-only">Duração</dt>
                    <dd>{formatDuration(c.durationMin)}</dd>
                  </div>
                </dl>
              </StaggerItem>
            ))}
          </Stagger>

          {/* Desktop: table */}
          <div className="hidden overflow-hidden rounded-2xl border bg-card shadow-soft lg:block">
            <table className="w-full text-sm">
              <caption className="sr-only">Cursos</caption>
              <thead className="border-b bg-muted/40 text-xs text-muted-foreground">
                <tr>
                  <th scope="col" className="px-5 py-3 text-left font-medium">Curso</th>
                  <th scope="col" className="px-3 py-3 text-left font-medium">Trilha</th>
                  <th scope="col" className="px-3 py-3 text-left font-medium">Status</th>
                  <th scope="col" className="px-3 py-3 text-right font-medium">Aulas</th>
                  <th scope="col" className="px-3 py-3 text-right font-medium">Matrículas</th>
                  <th scope="col" className="px-3 py-3 text-right font-medium">Conclusão</th>
                  <th scope="col" className="px-3 py-3 text-left font-medium">Atualizado</th>
                  <th scope="col" className="w-12 px-3 py-3"><span className="sr-only">Ações</span></th>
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
                              {LEVEL_LABELS[c.level]} · {plural(c.modules, "módulo", "módulos")} ·{" "}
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
                        {formatRelative(c.updatedAt)}
                      </td>
                      <td className="px-3 py-3.5 text-right">{actions(c)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-muted-foreground" aria-live="polite">
            Mostrando {filtered.length} de {plural(courses.length, "curso", "cursos")}.
          </p>
        </>
      )}

      <ConfirmDialog
        open={toDelete !== null}
        onOpenChange={(o) => !o && setToDelete(null)}
        title="Excluir curso?"
        description={
          toDelete && (
            <p>
              <strong className="text-foreground">{toDelete.title}</strong> será excluído com todos os módulos, aulas,{" "}
              {plural(toDelete.enrollments, "matrícula", "matrículas")} e o progresso dos alunos. Essa ação não pode ser
              desfeita.
            </p>
          )
        }
        confirmText={toDelete?.slug}
        confirmLabel="Excluir curso"
        onConfirm={() => remove(toDelete!)}
      />
    </div>
  );
}

