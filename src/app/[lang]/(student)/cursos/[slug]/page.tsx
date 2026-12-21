import { Award, BookOpen, ChevronRight, Clock3, FileText, Layers, PlayCircle, RotateCcw } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { EnrollButton } from "@/components/course/enroll-button";
import { formatDuration, plural } from "@/components/course/labels";
import { LevelIndicator } from "@/components/course/level-indicator";
import { ProgressBar } from "@/components/course/progress-bar";
import { Syllabus, syllabusTotals } from "@/components/course/syllabus";
import { LessonMarkdown } from "@/components/lesson/markdown";
import { FadeIn } from "@/components/layout/motion";
import { ProgressRing } from "@/components/layout/progress-ring";
import { TrackBadge } from "@/components/layout/track-badge";
import { getTrack } from "@/components/layout/tracks";
import { TutorPanel } from "@/components/tutor/tutor-panel";
import { buttonVariants } from "@/components/ui/button";
import { formatDate } from "@/i18n/format";
import { getLocale, getT } from "@/i18n/server";
import { cn } from "@/lib/utils";
import { requirePageUser } from "@/server/auth/guards";
import { getCourseDetail, slugSchema } from "@/server/services/catalog";
import { listMyCertificates } from "@/server/services/progress";

export const instant = false;

export async function generateMetadata({ params }: PageProps<"/[lang]/cursos/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const [{ user }, t] = await Promise.all([requirePageUser(), getT()]);
  const parsed = slugSchema.safeParse(slug);
  const course = parsed.success ? await getCourseDetail(user.id, parsed.data, { includeDrafts: user.role === "admin" }) : null;
  return { title: course?.title ?? t("Curso") };
}

export default async function CoursePage({ params }: PageProps<"/[lang]/cursos/[slug]">) {
  const [{ slug }, { user }, t, locale] = await Promise.all([params, requirePageUser(), getT(), getLocale()]);
  const parsed = slugSchema.safeParse(slug);
  if (!parsed.success) notFound();
  const isAdmin = user.role === "admin";
  const course = await getCourseDetail(user.id, parsed.data, { includeDrafts: isAdmin });
  if (!course) notFound();

  const track = getTrack(course.track.slug);
  const { enrolled, completedAt, percent, lessonsCompleted } = course.progress;
  const canAccess = enrolled || isAdmin;
  const totals = syllabusTotals(course.modules, t);
  const certificate = completedAt
    ? (await listMyCertificates(user.id)).find((c) => c.courseId === course.id)
    : undefined;
  const resumeHref = course.resumeLessonId ? `/cursos/${course.slug}/aulas/${course.resumeLessonId}` : null;

  const primaryCta = !canAccess ? (
    <EnrollButton courseId={course.id} courseSlug={course.slug} />
  ) : resumeHref ? (
    <Link href={resumeHref} className={cn(buttonVariants({ size: "lg" }), "h-11 rounded-xl px-5 text-sm shadow-soft")}>
      {completedAt ? <RotateCcw aria-hidden="true" /> : <PlayCircle aria-hidden="true" />}
      {completedAt ? t("Revisar curso") : lessonsCompleted > 0 ? t("Continuar de onde parei") : t("Começar curso")}
    </Link>
  ) : null;

  return (
    <div className={cn(track.scope, "space-y-8")}>
      <nav aria-label={t("Trilha de navegação")} className="flex items-center gap-1 text-sm text-muted-foreground">
        <Link href="/cursos" className="hover:text-foreground">
          {t("Cursos")}
        </Link>
        <ChevronRight className="size-3.5" aria-hidden="true" />
        <Link href={`/trilhas/${track.slug}`} className="hover:text-foreground">
          {t("Trilha {name}", { name: track.name })}
        </Link>
      </nav>

      {/* Hero */}
      <FadeIn>
        <section className="relative overflow-hidden rounded-3xl border bg-card bg-track-wash p-5 shadow-lifted sm:p-8">
          <div aria-hidden="true" className="pointer-events-none absolute -top-28 -right-28 size-80 rounded-full bg-track-gradient opacity-20 blur-3xl" />
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-grid text-track opacity-[0.15] [mask-image:linear-gradient(to_left,black,transparent_60%)]" />
          <div className="relative flex flex-col gap-8 lg:flex-row lg:items-center">
            <div className="min-w-0 flex-1 space-y-4">
              <div className="flex flex-wrap items-center gap-2.5">
                <TrackBadge track={track.slug} />
                <span className="text-xs font-medium text-muted-foreground">{t("Curso {n} da trilha", { n: course.positionInTrack })}</span>
                <span aria-hidden="true" className="text-muted-foreground/50">·</span>
                <LevelIndicator level={course.level} />
                {course.status === "draft" && (
                  <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-medium text-amber-700 dark:text-amber-300">
                    {t("Rascunho (visível só para admins)")}
                  </span>
                )}
              </div>
              <h1 className="max-w-3xl">{course.title}</h1>
              <p className="max-w-2xl text-pretty text-muted-foreground md:text-lg">{course.summary}</p>
              <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
                <li className="inline-flex items-center gap-1.5">
                  <Layers className="size-4" aria-hidden="true" />
                  {totals.label}
                </li>
                <li className="inline-flex items-center gap-1.5">
                  <BookOpen className="size-4" aria-hidden="true" />
                  {plural(course.lessonCount, t("aula"), t("aulas"))}
                </li>
                <li className="inline-flex items-center gap-1.5">
                  <Clock3 className="size-4" aria-hidden="true" />
                  {formatDuration(course.durationMin, locale)}
                </li>
                <li className="inline-flex items-center gap-1.5">
                  <PlayCircle className="size-4" aria-hidden="true" />
                  {plural(totals.video, t("vídeo"), t("vídeos"))}
                </li>
                <li className="inline-flex items-center gap-1.5">
                  <FileText className="size-4" aria-hidden="true" />
                  {plural(totals.text, t("leitura"), t("leituras"))}
                </li>
              </ul>
              <div className="flex flex-wrap items-center gap-3 pt-2">
                {primaryCta}
                {certificate && (
                  <Link
                    href={`/certificados/${certificate.code}`}
                    className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-11 rounded-xl px-5 text-sm")}
                  >
                    <Award aria-hidden="true" />
                    {t("Ver certificado")}
                  </Link>
                )}
              </div>
            </div>

            {enrolled && (
              <div className="flex items-center gap-5 rounded-2xl border bg-background/60 p-5 backdrop-blur-sm lg:w-72 lg:flex-col lg:text-center">
                <ProgressRing value={percent} size={96} track={track.slug} label={t("Progresso no curso")} />
                <div className="space-y-1">
                  <p className="text-sm font-semibold">
                    {completedAt ? t("Curso concluído!") : percent > 0 ? t("Você está indo bem") : t("Pronto para começar")}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {course.lessonCount === 1
                      ? t("{done} de {total} aula concluída", { done: lessonsCompleted, total: course.lessonCount })
                      : t("{done} de {total} aulas concluídas", { done: lessonsCompleted, total: course.lessonCount })}
                  </p>
                  {completedAt && (
                    <p className="text-xs text-muted-foreground">{t("em {date}", { date: formatDate(locale, completedAt) })}</p>
                  )}
                </div>
              </div>
            )}
          </div>
        </section>
      </FadeIn>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0 space-y-10">
          <section aria-labelledby="sobre" className="space-y-2">
            <h2 id="sobre">{t("Sobre o curso")}</h2>
            <LessonMarkdown>{course.descriptionMd}</LessonMarkdown>
          </section>

          <section aria-labelledby="conteudo-curso" className="space-y-4">
            <div className="flex items-end justify-between gap-4">
              <h2 id="conteudo-curso">{t("Conteúdo do curso")}</h2>
              <p className="text-sm text-muted-foreground">
                {totals.label} · {plural(course.lessonCount, t("aula"), t("aulas"))}
              </p>
            </div>
            {!canAccess && (
              <p className="rounded-xl border border-dashed bg-track-soft/40 px-4 py-3 text-sm text-muted-foreground">
                {t("Matricule-se para liberar as aulas e o tutor de IA deste curso.")}
              </p>
            )}
            <Syllabus courseSlug={course.slug} modules={course.modules} canAccess={canAccess} />
          </section>
        </div>

        <aside className="hidden space-y-4 lg:sticky lg:top-8 lg:block lg:self-start">
          <div className="rounded-2xl border bg-card p-5 shadow-soft">
            <h2 className="text-base">{t("Seu progresso")}</h2>
            {enrolled ? (
              <>
                <div className="mt-4 flex items-center gap-3">
                  <ProgressBar value={percent} className="flex-1" label={t("Progresso no curso")} />
                  <span className="font-mono text-sm font-medium tabular-nums">{percent}%</span>
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  {t("Matriculado em {date}", { date: formatDate(locale, course.progress.enrolledAt!, { dateStyle: "medium" }) })}
                </p>
              </>
            ) : (
              <p className="mt-2 text-sm text-muted-foreground">
                {isAdmin
                  ? t("Você está vendo este curso como administrador.")
                  : t("Você ainda não está matriculado. A matrícula é gratuita e libera todas as aulas.")}
              </p>
            )}
            {primaryCta && <div className="mt-4 [&>*]:w-full">{primaryCta}</div>}
          </div>
          <div className="rounded-2xl border bg-card p-5 shadow-soft">
            <h2 className="text-base">{t("Neste curso")}</h2>
            <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
              {[
                [t("Aulas"), String(course.lessonCount)],
                [t("Duração"), formatDuration(course.durationMin, locale)],
                [t("Vídeos"), String(totals.video)],
                [t("Leituras"), String(totals.text)],
              ].map(([k, v]) => (
                <div key={k} className="rounded-xl bg-muted/50 p-3">
                  <dt className="text-xs text-muted-foreground">{k}</dt>
                  <dd className="mt-0.5 font-mono font-semibold tabular-nums">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </aside>
      </div>

      {canAccess && (
        <TutorPanel
          key={`${user.id}:${course.id}`}
          courseId={course.id}
          courseTitle={course.title}
          starterQuestions={course.starterQuestions}
        />
      )}
    </div>
  );
}
