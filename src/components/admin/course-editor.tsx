"use client";

import { ExternalLink, Eye, EyeOff, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { FadeIn } from "@/components/layout/motion";
import { PageHeader } from "@/components/layout/page-header";
import { getTrack } from "@/components/layout/tracks";
import { Button, buttonVariants } from "@/components/ui/button";
import { LEVEL_LABELS } from "@/lib/admin-schemas";
import { cn } from "@/lib/utils";

import { adminApi } from "./api";
import { ConfirmDialog } from "./confirm-dialog";
import { CourseDetailsForm } from "./course-details-form";
import { CurriculumEditor } from "./curriculum-editor";
import { formatDateTime, plural } from "./format";
import { LessonSheet, type LessonSheetTarget } from "./lesson-sheet";
import { StatusBadge } from "./status-badge";
import type { EditorCourse } from "./types";

/** Polls the course tree every 3s while a summary is being generated (max ~30s). */
const SUMMARY_POLL_ATTEMPTS = 10;
const SUMMARY_POLL_MS = 3000;

/**
 * Admin course editor: details form + curriculum editor + lesson sheet, sharing one
 * course tree state. All writes go through /api/v1/admin/*; after each one the tree is
 * re-fetched (GET /admin/courses/:id) so positions and AI summary states are exact.
 */
export function CourseEditor({ initialCourse }: { initialCourse: EditorCourse }) {
  const router = useRouter();
  const [course, setCourse] = useState(initialCourse);
  const [generating, setGenerating] = useState<Set<string>>(new Set());
  const [lessonTarget, setLessonTarget] = useState<LessonSheetTarget>(null);
  const [deleting, setDeleting] = useState(false);
  const [statusBusy, setStatusBusy] = useState(false);
  const published = course.status === "published";
  const t = getTrack(course.track);

  /** Re-fetches the course tree from the API (dates/positions straight from the DB). */
  const reload = useCallback(async () => {
    const { course: fresh } = await adminApi<{ course: EditorCourse }>(`/courses/${initialCourse.id}`);
    setCourse(fresh);
  }, [initialCourse.id]);

  // Per-lesson pollers waiting for an async AI summary to land.
  const pollers = useRef(new Map<string, ReturnType<typeof setInterval>>());
  const stopWatch = useCallback((lessonId: string) => {
    const timer = pollers.current.get(lessonId);
    if (timer) clearInterval(timer);
    pollers.current.delete(lessonId);
    setGenerating((prev) => {
      if (!prev.has(lessonId)) return prev;
      const next = new Set(prev);
      next.delete(lessonId);
      return next;
    });
  }, []);

  /** Marks a lesson as "gerando…" and polls until its summary lands (or the watch gives up). */
  const watchSummary = useCallback(
    (lessonId: string) => {
      if (pollers.current.has(lessonId)) return;
      setGenerating((prev) => new Set(prev).add(lessonId));
      const startMs = Date.parse(
        String(course.modules.flatMap((m) => m.lessons).find((l) => l.id === lessonId)?.aiSummaryAt ?? ""),
      );
      let attempts = 0;
      pollers.current.set(
        lessonId,
        setInterval(async () => {
          attempts += 1;
          try {
            const { course: fresh } = await adminApi<{ course: EditorCourse }>(`/courses/${initialCourse.id}`);
            setCourse(fresh);
            const lesson = fresh.modules.flatMap((m) => m.lessons).find((l) => l.id === lessonId);
            // Content changed → "stale"; just created → "missing". A forced regeneration of
            // an already-fresh summary keeps "fresh", so also watch aiSummaryAt advance.
            const summaryAtMs = Date.parse(String(lesson?.aiSummaryAt ?? ""));
            const stillWaiting =
              lesson?.summaryState === "stale" ||
              lesson?.summaryState === "missing" ||
              (Number.isNaN(startMs) ? Boolean(lesson?.aiSummaryAt) : summaryAtMs === startMs);
            if (!lesson || !stillWaiting || attempts >= SUMMARY_POLL_ATTEMPTS) {
              stopWatch(lessonId);
            }
          } catch {
            stopWatch(lessonId);
          }
        }, SUMMARY_POLL_MS),
      );
    },
    [course, initialCourse.id, stopWatch],
  );

  // Never leak pollers when the editor unmounts.
  useEffect(
    () => () => {
      for (const timer of pollers.current.values()) clearInterval(timer);
      pollers.current.clear();
    },
    [],
  );

  async function togglePublish() {
    const next = published ? "draft" : "published";
    setStatusBusy(true);
    try {
      await adminApi(`/courses/${course.id}`, { method: "PATCH", body: { status: next } });
      toast.success(next === "published" ? "Curso publicado" : "Curso despublicado", {
        description:
          next === "published" ? "Já aparece no catálogo dos alunos." : "Saiu do catálogo; matrículas são mantidas.",
      });
      await reload();
      router.refresh();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setStatusBusy(false);
    }
  }

  async function remove() {
    try {
      await adminApi(`/courses/${course.id}?confirm=${encodeURIComponent(course.slug)}`, { method: "DELETE" });
      toast.success("Curso excluído");
      router.push("/admin/cursos");
    } catch (err) {
      toast.error((err as Error).message);
      throw err;
    }
  }

  const totalLessons = course.modules.reduce((n, m) => n + m.lessons.length, 0);

  return (
    <div className={cn(t.scope, "space-y-6")}>
      <FadeIn>
        <PageHeader
          eyebrow={`Trilha ${t.name} · ${LEVEL_LABELS[course.level]}`}
          title={course.title}
          description={
            <span>
              Atualizado em <time dateTime={String(course.updatedAt)}>{formatDateTime(course.updatedAt)}</time> ·{" "}
              {plural(course.enrollments, "matrícula", "matrículas")} ·{" "}
              {plural(course.completions, "conclusão", "conclusões")}
            </span>
          }
          actions={
            <>
              {published ? (
                <Link
                  href={`/cursos/${course.slug}`}
                  target="_blank"
                  title="Abrir a página pública do curso"
                  className={buttonVariants({ variant: "outline" })}
                >
                  <ExternalLink aria-hidden="true" /> Ver como aluno
                </Link>
              ) : (
                <Button
                  variant="outline"
                  disabled
                  title="Disponível somente para cursos publicados"
                  aria-disabled="true"
                >
                  <ExternalLink aria-hidden="true" /> Ver como aluno
                </Button>
              )}
              <Button variant="outline" onClick={togglePublish} disabled={statusBusy} aria-busy={statusBusy}>
                {published ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
                {published ? "Despublicar" : "Publicar"}
              </Button>
              <Button variant="destructive" onClick={() => setDeleting(true)}>
                <Trash2 aria-hidden="true" /> Excluir
              </Button>
            </>
          }
          className="pb-0"
        />
        <div className="flex flex-wrap items-center gap-2.5 pt-3">
          <StatusBadge status={course.status} />
          <span className="text-xs text-muted-foreground">
            Curso {course.positionInTrack} da trilha · {plural(totalLessons, "aula", "aulas")} ·{" "}
            <code className="font-mono">/cursos/{course.slug}</code>
          </span>
        </div>
      </FadeIn>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <CourseDetailsForm course={course} onSaved={reload} />
        <CurriculumEditor
          course={course}
          setCourse={setCourse}
          reload={reload}
          generating={generating}
          onEditLesson={(lesson) => setLessonTarget({ kind: "edit", lesson })}
          onAddLesson={(moduleId) => setLessonTarget({ kind: "create", moduleId })}
        />
      </div>

      <LessonSheet
        target={lessonTarget}
        modules={course.modules}
        generating={generating}
        onClose={() => setLessonTarget(null)}
        onSaved={async (lessonId, contentChanged) => {
          await reload();
          if (contentChanged) watchSummary(lessonId);
        }}
        onRegenerate={async (lessonId) => {
          await adminApi(`/lessons/${lessonId}/summary`, { method: "POST" });
          watchSummary(lessonId);
        }}
      />

      <ConfirmDialog
        open={deleting}
        onOpenChange={(o) => !o && setDeleting(false)}
        title="Excluir curso?"
        description={
          <p>
            <strong className="text-foreground">{course.title}</strong> será excluído com todos os módulos, aulas,{" "}
            {plural(course.enrollments, "matrícula", "matrículas")} e o progresso dos alunos. Essa ação não pode ser
            desfeita.
          </p>
        }
        confirmText={course.slug}
        confirmLabel="Excluir curso"
        onConfirm={remove}
      />
    </div>
  );
}
