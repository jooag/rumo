import { ChevronLeft, Clock3, Lock, Sparkles } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { LESSON_TYPE, lessonTypeLabel } from "@/components/course/labels";
import { ProgressBar } from "@/components/course/progress-bar";
import { Syllabus } from "@/components/course/syllabus";
import { CompleteButton, CourseDoneBanner } from "@/components/lesson/complete-button";
import { LessonNav } from "@/components/lesson/lesson-nav";
import { LessonMarkdown, stripLeadingH1 } from "@/components/lesson/markdown";
import { SyllabusSheet } from "@/components/lesson/syllabus-sheet";
import { VideoPlayer } from "@/components/lesson/video-player";
import { EmptyState } from "@/components/layout/empty-state";
import { FadeIn } from "@/components/layout/motion";
import { getTrack } from "@/components/layout/tracks";
import { TutorPanel } from "@/components/tutor/tutor-panel";
import { buttonVariants } from "@/components/ui/button";
import { getT } from "@/i18n/server";
import { cn } from "@/lib/utils";
import { requirePageUser } from "@/server/auth/guards";
import { StudentError, uuidSchema } from "@/server/services/catalog";
import { listMyCertificates, openLesson, type LessonView } from "@/server/services/progress";

export const instant = false;
export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("Aula") };
}

export default async function LessonPage({ params }: PageProps<"/[lang]/cursos/[slug]/aulas/[lessonId]">) {
  const [{ slug, lessonId }, session, t] = await Promise.all([params, requirePageUser(), getT()]);
  const id = uuidSchema.safeParse(lessonId);
  if (!id.success) notFound();

  let view: LessonView;
  try {
    // Authorizes (enrolled or admin) and records lesson_progress(started, last_seen_at).
    view = await openLesson(session, id.data);
  } catch (err) {
    if (err instanceof StudentError && err.status === 404) notFound();
    if (err instanceof StudentError && err.status === 403) return <NotEnrolled slug={slug} />;
    throw err;
  }
  if (view.course.slug !== slug) redirect(`/cursos/${view.course.slug}/aulas/${view.lesson.id}`);

  const { lesson, course } = view;
  const track = getTrack(view.track.slug);
  const TypeIcon = LESSON_TYPE[lesson.type].icon;
  const certificateCode = course.completedAt
    ? ((await listMyCertificates(session.user.id)).find((c) => c.courseId === course.id)?.code ?? null)
    : null;
  const nextHref = view.next ? `/cursos/${course.slug}/aulas/${view.next.id}` : null;
  const completedLabel =
    course.lessonCount === 1
      ? t("{done} de {total} aula concluída", { done: course.lessonsCompleted, total: course.lessonCount })
      : t("{done} de {total} aulas concluídas", { done: course.lessonsCompleted, total: course.lessonCount });
  const progressLabel = `${completedLabel} · ${course.percent}%`;
  const body = stripLeadingH1(lesson.contentMd);

  const syllabus = (
    <Syllabus
      courseSlug={course.slug}
      modules={view.modules}
      canAccess
      currentLessonId={lesson.id}
      variant="compact"
    />
  );

  return (
    <div className={cn(track.scope, "lg:grid lg:grid-cols-[272px_minmax(0,1fr)] lg:gap-10")}>
      {/* Desktop syllabus sidebar */}
      <aside className="hidden lg:block" aria-label={t("Conteúdo do curso")}>
        <div className="sticky top-8 flex max-h-[calc(100dvh-4rem)] flex-col overflow-hidden rounded-2xl border bg-card shadow-soft">
          <div className="border-b p-4">
            <Link
              href={`/cursos/${course.slug}`}
              className="line-clamp-2 text-sm font-semibold tracking-tight hover:text-track-strong"
            >
              {course.title}
            </Link>
            <div className="mt-3 flex items-center gap-2">
              <ProgressBar value={course.percent} size="sm" className="flex-1" label={t("Progresso no curso")} />
              <span className="font-mono text-xs font-medium tabular-nums">{course.percent}%</span>
            </div>
            <p className="mt-1.5 text-xs text-muted-foreground">
              {completedLabel}
            </p>
          </div>
          <div className="flex-1 overflow-y-auto p-2 [scrollbar-width:thin]">{syllabus}</div>
        </div>
      </aside>

      <article className="min-w-0 space-y-8">
        <div className="flex items-center justify-between gap-3">
          <Link
            href={`/cursos/${course.slug}`}
            className="inline-flex min-w-0 items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
          >
            <ChevronLeft className="size-4 shrink-0" aria-hidden="true" />
            <span className="truncate">{course.title}</span>
          </Link>
          <SyllabusSheet title={course.title} progressLabel={progressLabel} scope={track.scope}>
            {syllabus}
          </SyllabusSheet>
        </div>

        <FadeIn key={lesson.id} className="space-y-8">
          <header className="space-y-3">
            <p className="text-xs font-medium tracking-wide text-track-strong uppercase">
              {t("Módulo {module} · Aula {n} de {total}", {
                module: lesson.modulePosition,
                n: lesson.number,
                total: course.lessonCount,
              })}
            </p>
            <h1 className="max-w-3xl">{lesson.title}</h1>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <TypeIcon className="size-4" aria-hidden="true" />
                {lessonTypeLabel(t, lesson.type)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock3 className="size-4" aria-hidden="true" />
                {lesson.durationMin} min
              </span>
              <span className="truncate">{lesson.moduleTitle}</span>
            </div>
          </header>

          {lesson.type === "video" && (
            <VideoPlayer url={lesson.videoUrl} title={lesson.title} durationMin={lesson.durationMin} />
          )}

          {lesson.aiSummary && (
            <div className="flex gap-3 rounded-2xl border bg-track-soft/40 p-4">
              <Sparkles className="mt-0.5 size-4 shrink-0 text-track-strong" aria-hidden="true" />
              <div className="space-y-1">
                <p className="text-xs font-semibold tracking-wide text-track-strong uppercase">{t("Nesta aula")}</p>
                <p className="text-sm leading-relaxed text-pretty text-foreground/85">{lesson.aiSummary}</p>
              </div>
            </div>
          )}

          <section id="transcricao" aria-label={lesson.type === "video" ? t("Transcrição") : t("Conteúdo da aula")} className="scroll-mt-24">
            {lesson.type === "video" && (
              <h2 className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                {t("Transcrição e notas")}
              </h2>
            )}
            <LessonMarkdown className="max-w-[72ch]">{body}</LessonMarkdown>
          </section>

          <div className="space-y-6 border-t pt-8">
            {view.enrolled ? (
              course.completedAt && lesson.status === "completed" && !view.next ? (
                <CourseDoneBanner code={certificateCode} />
              ) : (
                <div className="flex flex-col gap-3 rounded-2xl border bg-card p-4 shadow-soft sm:flex-row sm:items-center sm:justify-between sm:p-5">
                  <div>
                    <p className="text-sm font-semibold">
                      {lesson.status === "completed" ? t("Você já concluiu esta aula") : t("Terminou a aula?")}
                    </p>
                    <p className="text-sm text-muted-foreground">{progressLabel}</p>
                  </div>
                  <CompleteButton
                    key={lesson.id}
                    lessonId={lesson.id}
                    completed={lesson.status === "completed"}
                    nextHref={nextHref}
                  />
                </div>
              )
            ) : (
              <p className="rounded-2xl border border-dashed p-4 text-sm text-muted-foreground">
                {t("Você está vendo esta aula como administrador; o progresso não é registrado.")}
              </p>
            )}
            <LessonNav courseSlug={course.slug} prev={view.prev} next={view.next} />
          </div>
        </FadeIn>
      </article>

      <TutorPanel
        key={`${session.user.id}:${course.id}`}
        courseId={course.id}
        courseTitle={course.title}
        starterQuestions={course.starterQuestions}
        currentLessonId={lesson.id}
      />
    </div>
  );
}

async function NotEnrolled({ slug }: { slug: string }) {
  const t = await getT();
  return (
    <EmptyState
      icon={Lock}
      title={t("Aula disponível para alunos matriculados")}
      description={t("Matricule-se no curso para assistir às aulas, registrar seu progresso e usar o tutor de IA.")}
      action={
        <Link href={`/cursos/${slug}`} className={cn(buttonVariants({ size: "lg" }), "h-11 rounded-xl px-5")}>
          {t("Ver curso e matricular-se")}
        </Link>
      }
      className="mt-8"
    />
  );
}
