import { ArrowRight, BookOpenCheck, Clock3, Flame, PlayCircle } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, cache } from "react";

import { FadeIn, Stagger, StaggerItem } from "@/components/layout/motion";
import { PageHeader } from "@/components/layout/page-header";
import { ProgressRing } from "@/components/layout/progress-ring";
import { TrackBadge } from "@/components/layout/track-badge";
import { TRACK_ORDER, getTrack, type TrackSlug } from "@/components/layout/tracks";
import { TutorPanel } from "@/components/tutor/tutor-panel";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { intlLocale } from "@/i18n/config";
import { formatDate } from "@/i18n/format";
import { getLocale, getT } from "@/i18n/server";
import { cn } from "@/lib/utils";
import { requirePageUser } from "@/server/auth/guards";
import { getGlobalTutorStarters } from "@/server/services/catalog";
import { getMyProgress, type ContinueItem, type MyProgress } from "@/server/services/progress";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("Início") };
}
// Behind an auth-gated (blocking) layout: instant-navigation validation would render it without
// cookies and hit the login redirect, so it is opted out explicitly.
export const instant = false;

/** One shared fetch for the whole page (memoized per request). */
const loadProgress = cache(async (): Promise<MyProgress> => {
  const { user } = await requirePageUser();
  return getMyProgress(user.id);
});

export default function InicioPage() {
  return (
    <div className="space-y-10">
      <Greeting />

      <Suspense fallback={<BodySkeleton />}>
        <ProgressSections />
      </Suspense>

      <Suspense fallback={null}>
        <GlobalTutor />
      </Suspense>
    </div>
  );
}

/**
 * Global tutor ("Pergunte sobre seus cursos", SPEC M4 scope=global): answers
 * across every enrolled course. Hidden until the student enrolls somewhere
 * (the API would answer 403 NO_ENROLLMENTS anyway).
 */
async function GlobalTutor() {
  const { user } = await requirePageUser();
  const progress = await loadProgress();
  if (progress.courses.length === 0) return null;
  const [starters, t] = await Promise.all([getGlobalTutorStarters(user.id), getT()]);
  const n = progress.courses.length;
  return (
    <TutorPanel
      key={user.id}
      courseId={null}
      courseTitle={n === 1 ? t("{n} curso matriculado", { n }) : t("{n} cursos matriculados", { n })}
      starterQuestions={starters}
    />
  );
}

/** The layout already resolved the session (memoized), so this renders without a skeleton. */
async function Greeting() {
  const [{ user }, t] = await Promise.all([requirePageUser(), getT()]);
  const firstName = user.name.split(" ")[0] ?? user.name;
  return (
    <PageHeader
      eyebrow={t("Início")}
      title={
        <>
          {t("Olá,")} <span className="text-gradient-brand">{firstName}</span>
        </>
      }
      description={t("Que bom te ver por aqui. Pequenos passos todo dia levam longe.")}
      className="pb-0 md:pb-0"
    />
  );
}

async function ProgressSections() {
  const [progress, t] = await Promise.all([loadProgress(), getT()]);
  return (
    <>
      <FadeIn delay={0.05}>
        {progress.continue ? <ContinueCard item={progress.continue} /> : <FirstStepsCard hasEnrolled={progress.courses.length > 0} />}
      </FadeIn>

      <Stats stats={progress.stats} />

      <section aria-labelledby="tracks-title" className="space-y-4">
        <div className="flex items-end justify-between gap-4">
          <h2 id="tracks-title">{t("Suas trilhas")}</h2>
          <Link
            href="/trilhas"
            className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            {t("Ver todas")}
          </Link>
        </div>
        <Stagger className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" delay={0.15} stagger={0.08}>
          {TRACK_ORDER.map((slug) => {
            const tp = progress.tracks.find((x) => x.slug === slug);
            return (
              <StaggerItem key={slug} className="sm:last:col-span-2 lg:last:col-span-1">
                <TrackCard
                  slug={slug}
                  p={tp ?? { percent: 0, coursesCompleted: 0, courseCount: 0 }}
                />
              </StaggerItem>
            );
          })}
        </Stagger>
      </section>
    </>
  );
}

/** "Continue de onde parou" (last seen lesson) or a nudge towards the catalog. */
async function ContinueCard({ item }: { item: ContinueItem }) {
  const t = await getT();
  const tk = getTrack(item.trackSlug);
  const label = t("Módulo {module} · Aula {n} de {total}", {
    module: item.modulePosition,
    n: item.lessonNumber,
    total: item.lessonCount,
  });
  return (
    <section
      aria-labelledby="continue-title"
      className={cn(
        tk.scope,
        "relative overflow-hidden rounded-3xl border bg-card bg-track-wash p-5 shadow-lifted sm:p-7",
      )}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-24 size-64 rounded-full bg-track-gradient opacity-20 blur-3xl"
      />
      <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <p id="continue-title" className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              {t("Continue de onde parou")}
            </p>
            <TrackBadge track={tk.slug} />
          </div>
          <div>
            <p className="text-sm text-muted-foreground">{item.courseTitle}</p>
            <h3 className="mt-1 text-xl font-semibold tracking-tight text-balance sm:text-2xl">
              {item.lessonTitle}
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">{label}</p>
          </div>
          <div className="flex items-center gap-3 pt-1">
            <div
              className="h-2 flex-1 overflow-hidden rounded-full bg-track-soft"
              role="progressbar"
              aria-label={t("Progresso em {course}", { course: item.courseTitle })}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={item.percent}
            >
              <div className="h-full rounded-full bg-track-gradient" style={{ width: `${item.percent}%` }} />
            </div>
            <span className="font-mono text-sm font-medium tabular-nums">{item.percent}%</span>
          </div>
        </div>
        <Link
          href={`/cursos/${item.courseSlug}/aulas/${item.lessonId}`}
          className={cn(
            buttonVariants({ size: "lg" }),
            "h-11 shrink-0 rounded-xl px-5 text-sm shadow-soft",
          )}
        >
          <PlayCircle aria-hidden="true" />
          {t("Continuar aula")}
        </Link>
      </div>
    </section>
  );
}

async function FirstStepsCard({ hasEnrolled }: { hasEnrolled: boolean }) {
  const t = await getT();
  return (
    <section
      aria-labelledby="start-title"
      className="relative overflow-hidden rounded-3xl border bg-card p-5 shadow-soft sm:p-7"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-24 size-64 rounded-full bg-gradient-brand opacity-10 blur-3xl"
      />
      <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1 space-y-3">
          <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{t("Comece por aqui")}</p>
          <h3 id="start-title" className="text-xl font-semibold tracking-tight text-balance sm:text-2xl">
            {hasEnrolled ? t("Tudo em dia por aqui!") : t("Dê o primeiro passo na sua jornada")}
          </h3>
          <p className="max-w-xl text-sm text-pretty text-muted-foreground">
            {hasEnrolled
              ? t("Você concluiu tudo o que estava em andamento. Explore o catálogo para escolher o próximo curso.")
              : t("Escolha uma das três trilhas — Flow, Focus ou Mastery — e matricule-se no primeiro curso. É gratuito.")}
          </p>
        </div>
        <Link
          href="/cursos"
          className={cn(buttonVariants({ size: "lg" }), "h-11 shrink-0 rounded-xl px-5 text-sm shadow-soft")}
        >
          <ArrowRight aria-hidden="true" />
          {t("Explorar cursos")}
        </Link>
      </div>
    </section>
  );
}

async function Stats({ stats }: { stats: MyProgress["stats"] }) {
  const [t, locale] = await Promise.all([getT(), getLocale()]);
  const hours = stats.minutesStudied
    ? (stats.minutesStudied / 60).toLocaleString(intlLocale(locale), { maximumFractionDigits: 1 })
    : "0";
  const items = [
    { label: t("Aulas concluídas"), value: String(stats.lessonsCompleted), icon: BookOpenCheck },
    { label: t("Horas de estudo"), value: hours, icon: Clock3 },
    { label: t("Dias seguidos"), value: String(stats.streakDays), icon: Flame },
  ];

  return (
    <section aria-labelledby="stats-title">
      <h2 id="stats-title" className="sr-only">
        {t("Seus números")}
      </h2>
      <Stagger className="grid grid-cols-3 gap-3 md:gap-4" delay={0.1}>
        {items.map(({ label, value, icon: Icon }) => (
          <StaggerItem key={label} className="rounded-2xl border bg-card p-4 shadow-soft md:p-5">
            <Icon className="mb-3 size-5 text-muted-foreground" aria-hidden="true" />
            <p className="text-xl font-semibold tracking-tight tabular-nums md:text-2xl">{value}</p>
            <p className="mt-0.5 text-xs text-muted-foreground md:text-sm">{label}</p>
          </StaggerItem>
        ))}
      </Stagger>
      <WeekStrip week={stats.week} className="mt-3 md:mt-4" />
    </section>
  );
}

/** Last 7 days as dots: filled = some study activity that day. */
async function WeekStrip({ week, className }: { week: MyProgress["stats"]["week"]; className?: string }) {
  const [t, locale] = await Promise.all([getT(), getLocale()]);
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-2 rounded-2xl border bg-card px-4 py-3 shadow-soft",
        className,
      )}
    >
      <p className="text-xs font-medium text-muted-foreground">{t("Últimos 7 dias")}</p>
      <ol className="flex items-center gap-1.5" aria-label={t("Atividade nos últimos 7 dias")}>
        {week.map((d) => {
          const label = `${formatDate(locale, `${d.date}T12:00:00`, { weekday: "short" })} — ${
            d.active ? t("com atividade") : t("sem atividade")
          }`;
          return (
            <li key={d.date} className="contents">
              <span
                title={label}
                className={cn(
                  "size-2.5 rounded-full",
                  d.active
                    ? "bg-gradient-focus shadow-[0_0_6px_color-mix(in_oklch,var(--focus)_60%,transparent)]"
                    : "bg-muted-foreground/20",
                )}
              >
                <span className="sr-only">{label}</span>
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

async function TrackCard({
  slug,
  p,
}: {
  slug: TrackSlug;
  p: { percent: number; coursesCompleted: number; courseCount: number };
}) {
  const t = await getT();
  const tk = getTrack(slug);
  const Icon = tk.icon;
  return (
    <Link
      href={`/trilhas/${slug}`}
      className={cn(
        tk.scope,
        "group relative flex h-full flex-col overflow-hidden rounded-2xl border bg-card p-5 shadow-soft transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lifted",
      )}
    >
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-1 bg-track-gradient opacity-80"
      />
      <div className="flex items-start justify-between gap-4">
        <span className="flex size-11 items-center justify-center rounded-xl bg-track-gradient text-white shadow-glow">
          <Icon className="size-5" aria-hidden="true" />
        </span>
        <ProgressRing value={p.percent} size={56} track={slug} label={t("Progresso na trilha {name}", { name: tk.name })} />
      </div>
      <h3 className="mt-5 text-lg font-semibold tracking-tight">{tk.name}</h3>
      <p className="mt-1 text-sm text-muted-foreground">{t(tk.tagline)}</p>
      <div className="mt-auto flex items-center justify-between pt-6 text-sm">
        <span className="text-muted-foreground">
          <span className="font-mono font-medium text-foreground tabular-nums">{p.coursesCompleted}</span>{" "}
          {p.courseCount === 1 ? t("de {total} curso", { total: p.courseCount }) : t("de {total} cursos", { total: p.courseCount })}
        </span>
        <span className="inline-flex items-center gap-1 font-medium text-track-strong">
          {p.percent === 100 ? t("Revisar") : p.percent > 0 ? t("Continuar") : t("Começar")}
          <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </span>
      </div>
    </Link>
  );
}

async function BodySkeleton() {
  const t = await getT();
  return (
    <div className="space-y-10" aria-busy="true">
      <span className="sr-only">{t("Carregando seu progresso…")}</span>
      <Skeleton className="h-52 w-full rounded-3xl sm:h-48" />
      <div className="grid grid-cols-3 gap-3 md:gap-4">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-28 rounded-2xl" />
        ))}
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-48 rounded-2xl" />
        ))}
      </div>
    </div>
  );
}
