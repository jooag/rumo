import { ArrowRight, BookOpenCheck, Clock3, Flame, PlayCircle } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { FadeIn, Stagger, StaggerItem } from "@/components/layout/motion";
import { PageHeader } from "@/components/layout/page-header";
import { ProgressRing } from "@/components/layout/progress-ring";
import { TrackBadge } from "@/components/layout/track-badge";
import { TRACK_ORDER, TRACKS, type TrackSlug } from "@/components/layout/tracks";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { requirePageUser } from "@/server/auth/guards";

export const metadata: Metadata = { title: "Início" };
// Behind an auth-gated (blocking) layout: instant-navigation validation would render it without
// cookies and hit the login redirect, so it is opted out explicitly.
export const instant = false;

// TODO: wire to API — replace these mocks with GET /api/v1/me/home (continue lesson, stats, track progress).
const MOCK_CONTINUE = {
  track: "focus" as TrackSlug,
  courseTitle: "Foco profundo no dia a dia",
  courseSlug: "foco-profundo",
  lessonTitle: "Blocos de tempo e a regra dos 90 minutos",
  lessonId: "mock",
  moduleLabel: "Módulo 2 · Aula 4 de 9",
  progress: 44,
};

const MOCK_STATS = [
  { label: "Aulas concluídas", value: "23", icon: BookOpenCheck },
  { label: "Horas de estudo", value: "11,5", icon: Clock3 },
  { label: "Dias seguidos", value: "5", icon: Flame },
];

const MOCK_TRACK_PROGRESS: Record<TrackSlug, { pct: number; done: number; total: number }> = {
  flow: { pct: 100, done: 3, total: 3 },
  focus: { pct: 44, done: 1, total: 3 },
  mastery: { pct: 0, done: 0, total: 3 },
};

export default function InicioPage() {
  return (
    <div className="space-y-10">
      <Suspense fallback={<GreetingSkeleton />}>
        <Greeting />
      </Suspense>

      <FadeIn delay={0.05}>
        <ContinueCard />
      </FadeIn>

      <section aria-labelledby="stats-title">
        <h2 id="stats-title" className="sr-only">
          Seus números
        </h2>
        <Stagger className="grid grid-cols-3 gap-3 md:gap-4" delay={0.1}>
          {MOCK_STATS.map(({ label, value, icon: Icon }) => (
            <StaggerItem
              key={label}
              className="rounded-2xl border bg-card p-4 shadow-soft md:p-5"
            >
              <Icon className="mb-3 size-5 text-muted-foreground" aria-hidden="true" />
              <p className="text-xl font-semibold tracking-tight tabular-nums md:text-2xl">{value}</p>
              <p className="mt-0.5 text-xs text-muted-foreground md:text-sm">{label}</p>
            </StaggerItem>
          ))}
        </Stagger>
      </section>

      <section aria-labelledby="tracks-title" className="space-y-4">
        <div className="flex items-end justify-between gap-4">
          <h2 id="tracks-title">Suas trilhas</h2>
          <Link
            href="/trilhas"
            className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            Ver todas
          </Link>
        </div>
        <Stagger className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" delay={0.15} stagger={0.08}>
          {TRACK_ORDER.map((slug) => (
            <StaggerItem key={slug} className="sm:last:col-span-2 lg:last:col-span-1">
              <TrackCard slug={slug} />
            </StaggerItem>
          ))}
        </Stagger>
      </section>
    </div>
  );
}

async function Greeting() {
  const { user } = await requirePageUser();
  const firstName = user.name.split(" ")[0] ?? user.name;
  return (
    <PageHeader
      eyebrow="Início"
      title={
        <>
          Olá, <span className="text-gradient-brand">{firstName}</span>
        </>
      }
      description="Que bom te ver por aqui. Pequenos passos todo dia levam longe."
      className="pb-0 md:pb-0"
    />
  );
}

function GreetingSkeleton() {
  return (
    <div className="space-y-3">
      <Skeleton className="h-3 w-16" />
      <Skeleton className="h-9 w-56" />
      <Skeleton className="h-4 w-80 max-w-full" />
    </div>
  );
}

function ContinueCard() {
  const c = MOCK_CONTINUE;
  const t = TRACKS[c.track];
  return (
    <section
      aria-labelledby="continue-title"
      className={cn(
        t.scope,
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
              Continue de onde parou
            </p>
            <TrackBadge track={c.track} />
          </div>
          <div>
            <p className="text-sm text-muted-foreground">{c.courseTitle}</p>
            <h3 className="mt-1 text-xl font-semibold tracking-tight text-balance sm:text-2xl">
              {c.lessonTitle}
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">{c.moduleLabel}</p>
          </div>
          <div className="flex items-center gap-3 pt-1">
            <div
              className="h-2 flex-1 overflow-hidden rounded-full bg-track-soft"
              role="progressbar"
              aria-label="Progresso no curso"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={c.progress}
            >
              <div className="h-full rounded-full bg-track-gradient" style={{ width: `${c.progress}%` }} />
            </div>
            <span className="font-mono text-sm font-medium tabular-nums">{c.progress}%</span>
          </div>
        </div>
        <Link
          href={`/cursos/${c.courseSlug}/aulas/${c.lessonId}`}
          className={cn(
            buttonVariants({ size: "lg" }),
            "h-11 shrink-0 rounded-xl px-5 text-sm shadow-soft",
          )}
        >
          <PlayCircle aria-hidden="true" />
          Continuar aula
        </Link>
      </div>
    </section>
  );
}

function TrackCard({ slug }: { slug: TrackSlug }) {
  const t = TRACKS[slug];
  const p = MOCK_TRACK_PROGRESS[slug];
  const Icon = t.icon;
  return (
    <Link
      href={`/trilhas/${slug}`}
      className={cn(
        t.scope,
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
        <ProgressRing value={p.pct} size={56} track={slug} label={`Progresso na trilha ${t.name}`} />
      </div>
      <h3 className="mt-5 text-lg font-semibold tracking-tight">{t.name}</h3>
      <p className="mt-1 text-sm text-muted-foreground">{t.tagline}</p>
      <div className="mt-auto flex items-center justify-between pt-6 text-sm">
        <span className="text-muted-foreground">
          <span className="font-mono font-medium text-foreground tabular-nums">{p.done}</span> de {p.total} cursos
        </span>
        <span className="inline-flex items-center gap-1 font-medium text-track-strong">
          {p.pct === 100 ? "Revisar" : p.pct > 0 ? "Continuar" : "Começar"}
          <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </span>
      </div>
    </Link>
  );
}
