"use client";

import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Check,
  FileText,
  Layers,
  Loader2,
  MoreHorizontal,
  PencilLine,
  PlayCircle,
  Plus,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { EmptyState } from "@/components/layout/empty-state";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useT } from "@/i18n/client";
import { cn } from "@/lib/utils";

import { adminApi } from "./api";
import { ConfirmDialog } from "./confirm-dialog";
import { formatDuration } from "./format";
import type { EditorCourse, EditorLesson, EditorModule } from "./types";

type Props = {
  course: EditorCourse;
  setCourse: (c: EditorCourse) => void;
  reload: () => Promise<void>;
  generating: Set<string>;
  onEditLesson: (lesson: EditorLesson) => void;
  onAddLesson: (moduleId: string) => void;
};

type Pending = { kind: "module" | "lesson"; id: string; title: string } | null;

function reorderPayload(modules: EditorModule[]) {
  return { modules: modules.map((m) => ({ id: m.id, lessonIds: m.lessons.map((l) => l.id) })) };
}

function SummaryDot({ lesson, generating }: { lesson: EditorLesson; generating: boolean }) {
  const t = useT();
  const state = generating ? "generating" : lesson.summaryState;
  const meta = {
    generating: { label: t("Resumo de IA: gerando…"), cls: "text-focus", icon: Loader2 },
    fresh: { label: t("Resumo de IA atualizado"), cls: "text-success", icon: Sparkles },
    stale: { label: t("Resumo de IA desatualizado"), cls: "text-mastery-strong", icon: AlertCircle },
    missing: { label: t("Resumo de IA ainda não gerado"), cls: "text-muted-foreground/60", icon: Sparkles },
  }[state];
  const Icon = meta.icon;
  return (
    <Tooltip>
      <TooltipTrigger render={<span className={cn("inline-flex", meta.cls)} />}>
        <Icon className={cn("size-3.5", state === "generating" && "animate-spin")} aria-hidden="true" />
        <span className="sr-only">{meta.label}</span>
      </TooltipTrigger>
      <TooltipContent>{meta.label}</TooltipContent>
    </Tooltip>
  );
}

export function CurriculumEditor({ course, setCourse, reload, generating, onEditLesson, onAddLesson }: Props) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [renaming, setRenaming] = useState<{ id: string; title: string } | null>(null);
  const [newModule, setNewModule] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<Pending>(null);
  const modules = course.modules;
  const totalLessons = modules.reduce((n, m) => n + m.lessons.length, 0);

  /** Optimistic reorder through PATCH /courses/:id/reorder. */
  async function applyOrder(next: EditorModule[], announce: string) {
    // `busy` (reflected on the buttons) is the double-click guard: before it re-renders,
    // a second click would build `next` from the same stale `course`. The ref closes that gap.
    if (busyRef.current) return;
    busyRef.current = true;
    const prev = course;
    setCourse({ ...course, modules: next });
    setBusy(true);
    try {
      await adminApi(`/courses/${course.id}/reorder`, { method: "PATCH", body: reorderPayload(next) });
      toast.success(announce, { duration: 1500 });
    } catch (err) {
      setCourse(prev);
      toast.error(t((err as Error).message));
      await reload();
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  function moveModule(index: number, dir: -1 | 1) {
    const target = index + dir;
    if (target < 0 || target >= modules.length) return;
    const next = [...modules];
    [next[index], next[target]] = [next[target], next[index]];
    void applyOrder(next, t("Módulo movido"));
  }

  /** Moves a lesson up/down; at a module edge it jumps to the end/start of the neighbour module. */
  function moveLesson(mi: number, li: number, dir: -1 | 1) {
    const next = modules.map((m) => ({ ...m, lessons: [...m.lessons] }));
    const lessons = next[mi].lessons;
    const target = li + dir;
    if (target >= 0 && target < lessons.length) {
      [lessons[li], lessons[target]] = [lessons[target], lessons[li]];
    } else {
      const neighbour = next[mi + dir];
      if (!neighbour) return;
      const [lesson] = lessons.splice(li, 1);
      if (dir === -1) neighbour.lessons.push({ ...lesson, moduleId: neighbour.id });
      else neighbour.lessons.unshift({ ...lesson, moduleId: neighbour.id });
    }
    void applyOrder(next, t("Aula movida"));
  }

  async function saveRename() {
    if (!renaming) return;
    const title = renaming.title.trim();
    if (title.length < 3) {
      toast.error(t("O título precisa ter pelo menos 3 caracteres."));
      return;
    }
    setBusy(true);
    try {
      await adminApi(`/modules/${renaming.id}`, { method: "PATCH", body: { title } });
      setRenaming(null);
      await reload();
    } catch (err) {
      toast.error(t((err as Error).message));
    } finally {
      setBusy(false);
    }
  }

  async function addModule() {
    const title = (newModule ?? "").trim();
    if (title.length < 3) {
      toast.error(t("O título precisa ter pelo menos 3 caracteres."));
      return;
    }
    setBusy(true);
    try {
      await adminApi("/modules", { method: "POST", body: { courseId: course.id, title } });
      setNewModule(null);
      toast.success(t("Módulo adicionado"));
      await reload();
    } catch (err) {
      toast.error(t((err as Error).message));
    } finally {
      setBusy(false);
    }
  }

  async function confirmDelete() {
    if (!toDelete) return;
    try {
      await adminApi(`/${toDelete.kind === "module" ? "modules" : "lessons"}/${toDelete.id}`, { method: "DELETE" });
      toast.success(toDelete.kind === "module" ? t("Módulo excluído") : t("Aula excluída"));
      await reload();
    } catch (err) {
      toast.error(t((err as Error).message));
      throw err;
    }
  }

  const deletingModule = toDelete?.kind === "module" ? modules.find((m) => m.id === toDelete.id) : undefined;
  const deletingLessons = deletingModule?.lessons.length ?? 0;

  return (
    <div className="space-y-4" aria-busy={busy}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          {modules.length === 1 ? t("{n} módulo", { n: modules.length }) : t("{n} módulos", { n: modules.length })} ·{" "}
          {totalLessons === 1 ? t("{n} aula", { n: totalLessons }) : t("{n} aulas", { n: totalLessons })}.{" "}
          {t("Use as setas para reordenar.")}
        </p>
        {busy && (
          <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground" role="status">
            <Loader2 className="size-3.5 animate-spin" aria-hidden="true" /> {t("Salvando…")}
          </span>
        )}
      </div>

      {modules.length === 0 && newModule === null && (
        <EmptyState
          icon={Layers}
          title={t("Nenhum módulo ainda")}
          description={t("Organize o curso em módulos e adicione as aulas de cada um.")}
          action={
            <Button onClick={() => setNewModule("")}>
              <Plus aria-hidden="true" /> {t("Adicionar módulo")}
            </Button>
          }
        />
      )}

      <ol className="space-y-4">
        {modules.map((m, mi) => {
          const minutes = m.lessons.reduce((n, l) => n + l.durationMin, 0);
          const isRenaming = renaming?.id === m.id;
          return (
            <li key={m.id} className="overflow-hidden rounded-2xl border bg-card shadow-soft">
              <div className="flex items-center gap-3 border-b bg-muted/30 px-3 py-3 sm:px-4">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-track-soft font-mono text-sm font-semibold text-track-strong tabular-nums">
                  {mi + 1}
                </span>
                {isRenaming ? (
                  <form
                    className="flex min-w-0 flex-1 items-center gap-1.5"
                    onSubmit={(e) => {
                      e.preventDefault();
                      void saveRename();
                    }}
                  >
                    <Input
                      value={renaming.title}
                      onChange={(e) => setRenaming({ id: m.id, title: e.target.value })}
                      onKeyDown={(e) => e.key === "Escape" && setRenaming(null)}
                      aria-label={t("Título do módulo")}
                      autoFocus
                      maxLength={160}
                      className="h-9 rounded-lg bg-background"
                    />
                    <Button type="submit" size="icon" aria-label={t("Salvar título")} disabled={busy}>
                      <Check aria-hidden="true" />
                    </Button>
                    <Button type="button" variant="ghost" size="icon" aria-label={t("Cancelar")} onClick={() => setRenaming(null)}>
                      <X aria-hidden="true" />
                    </Button>
                  </form>
                ) : (
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate text-sm font-semibold sm:text-base">{m.title}</h3>
                    <p className="text-xs text-muted-foreground">
                      {m.lessons.length === 1 ? t("{n} aula", { n: m.lessons.length }) : t("{n} aulas", { n: m.lessons.length })} ·{" "}
                      {formatDuration(minutes)}
                    </p>
                  </div>
                )}
                {!isRenaming && (
                  <div className="flex shrink-0 items-center gap-0.5">
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={t("Mover módulo {title} para cima", { title: m.title })}
                      disabled={busy || mi === 0}
                      onClick={() => moveModule(mi, -1)}
                    >
                      <ArrowUp aria-hidden="true" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={t("Mover módulo {title} para baixo", { title: m.title })}
                      disabled={busy || mi === modules.length - 1}
                      onClick={() => moveModule(mi, 1)}
                    >
                      <ArrowDown aria-hidden="true" />
                    </Button>
                    <DropdownMenu>
                      <DropdownMenuTrigger
                        render={<Button variant="ghost" size="icon-sm" aria-label={t("Mais ações do módulo {title}", { title: m.title })} disabled={busy} />}
                      >
                        <MoreHorizontal aria-hidden="true" />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-44">
                        <DropdownMenuItem onClick={() => setRenaming({ id: m.id, title: m.title })}>
                          <PencilLine aria-hidden="true" /> {t("Renomear")}
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => onAddLesson(m.id)}>
                          <Plus aria-hidden="true" /> {t("Adicionar aula")}
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          variant="destructive"
                          onClick={() => setToDelete({ kind: "module", id: m.id, title: m.title })}
                        >
                          <Trash2 aria-hidden="true" /> {t("Excluir módulo")}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                )}
              </div>

              {m.lessons.length > 0 ? (
                <ol className="divide-y">
                  {m.lessons.map((l, li) => {
                    const first = mi === 0 && li === 0;
                    const last = mi === modules.length - 1 && li === m.lessons.length - 1;
                    const TypeIcon = l.type === "video" ? PlayCircle : FileText;
                    return (
                      <li key={l.id} className="group flex items-center gap-2 px-3 py-2.5 transition-colors hover:bg-muted/30 sm:gap-3 sm:px-4">
                        <span className="w-8 shrink-0 text-center font-mono text-xs text-muted-foreground tabular-nums">
                          {mi + 1}.{li + 1}
                        </span>
                        <span
                          className={cn(
                            "flex size-8 shrink-0 items-center justify-center rounded-lg",
                            l.type === "video" ? "bg-mastery-soft text-mastery-strong" : "bg-flow-soft text-flow-strong",
                          )}
                        >
                          <TypeIcon className="size-4" aria-hidden="true" />
                          <span className="sr-only">{l.type === "video" ? t("Vídeo") : t("Texto")}</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => onEditLesson(l)}
                          className="min-w-0 flex-1 rounded-md text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                        >
                          <span className="block truncate text-sm font-medium group-hover:underline">{l.title}</span>
                          <span className="flex items-center gap-2 text-xs text-muted-foreground">
                            {formatDuration(l.durationMin)}
                            <SummaryDot lesson={l} generating={generating.has(l.id)} />
                          </span>
                        </button>
                        <div className="flex shrink-0 items-center gap-0.5">
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={t("Mover aula {title} para cima", { title: l.title })}
                            disabled={busy || first}
                            onClick={() => moveLesson(mi, li, -1)}
                          >
                            <ArrowUp aria-hidden="true" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={t("Mover aula {title} para baixo", { title: l.title })}
                            disabled={busy || last}
                            onClick={() => moveLesson(mi, li, 1)}
                          >
                            <ArrowDown aria-hidden="true" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            className="hidden sm:inline-flex"
                            aria-label={t("Editar aula {title}", { title: l.title })}
                            onClick={() => onEditLesson(l)}
                          >
                            <PencilLine aria-hidden="true" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            className="text-muted-foreground hover:text-destructive"
                            aria-label={t("Excluir aula {title}", { title: l.title })}
                            disabled={busy}
                            onClick={() => setToDelete({ kind: "lesson", id: l.id, title: l.title })}
                          >
                            <Trash2 aria-hidden="true" />
                          </Button>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              ) : (
                <p className="px-4 py-5 text-center text-sm text-muted-foreground">{t("Este módulo ainda não tem aulas.")}</p>
              )}
              <div className="border-t px-3 py-2 sm:px-4">
                <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={() => onAddLesson(m.id)}>
                  <Plus aria-hidden="true" /> {t("Adicionar aula")}
                </Button>
              </div>
            </li>
          );
        })}
      </ol>

      {newModule !== null ? (
        <form
          className="flex flex-col gap-2 rounded-2xl border border-dashed bg-card p-3 sm:flex-row sm:items-center"
          onSubmit={(e) => {
            e.preventDefault();
            void addModule();
          }}
        >
          <Input
            value={newModule}
            onChange={(e) => setNewModule(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && setNewModule(null)}
            placeholder={t("Título do novo módulo")}
            aria-label={t("Título do novo módulo")}
            autoFocus
            maxLength={160}
            className="h-10 rounded-xl"
          />
          <div className="flex gap-2">
            <Button type="submit" className="h-10 flex-1 rounded-xl sm:flex-none" disabled={busy}>
              {busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Plus aria-hidden="true" />} {t("Adicionar")}
            </Button>
            <Button type="button" variant="ghost" className="h-10 rounded-xl" onClick={() => setNewModule(null)}>
              {t("Cancelar")}
            </Button>
          </div>
        </form>
      ) : (
        modules.length > 0 && (
          <button
            type="button"
            onClick={() => setNewModule("")}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed py-4 text-sm font-medium text-muted-foreground transition-colors outline-none hover:border-foreground/30 hover:bg-card hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <Plus className="size-4" aria-hidden="true" /> {t("Adicionar módulo")}
          </button>
        )
      )}

      <ConfirmDialog
        open={toDelete !== null}
        onOpenChange={(o) => !o && setToDelete(null)}
        title={toDelete?.kind === "module" ? t("Excluir módulo?") : t("Excluir aula?")}
        description={
          toDelete && (
            <p>
              <strong className="text-foreground">{toDelete.title}</strong>{" "}
              {toDelete.kind === "module"
                ? deletingLessons === 1
                  ? t("será excluído com {n} aula e o progresso dos alunos nela.", { n: deletingLessons })
                  : t("será excluído com {n} aulas e o progresso dos alunos nelas.", { n: deletingLessons })
                : t("será excluída, junto com o progresso dos alunos nela.")}{" "}
              {t("Essa ação não pode ser desfeita.")}
            </p>
          )
        }
        confirmLabel={toDelete?.kind === "module" ? t("Excluir módulo") : t("Excluir aula")}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
