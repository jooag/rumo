import { Award, BookOpen, CalendarDays, GraduationCap, House, Mail, UserRound } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { Stagger, StaggerItem } from "@/components/layout/motion";
import { LocalePicker } from "@/components/layout/locale-switcher";
import { PageHeader } from "@/components/layout/page-header";
import { SignOutButton } from "@/components/layout/sign-out-button";
import { ThemePicker } from "@/components/layout/theme-picker";
import { TrackBadge } from "@/components/layout/track-badge";
import { getTrack } from "@/components/layout/tracks";
import { initials } from "@/components/layout/types";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { formatDate } from "@/i18n/format";
import { getLocale, getT } from "@/i18n/server";
import { cn } from "@/lib/utils";
import { requirePageUser } from "@/server/auth/guards";
import { getMyProgress } from "@/server/services/progress";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("Perfil") };
}
// Behind an auth-gated (blocking) layout: instant-navigation validation would render it without
// cookies and hit the login redirect, so it is opted out explicitly.
export const instant = false;

export default async function PerfilPage() {
  const { user } = await requirePageUser();
  const [progress, t, locale] = await Promise.all([getMyProgress(user.id), getT(), getLocale()]);
  const completed = progress.courses.filter((c) => c.progress.completedAt);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow={t("Perfil")}
        title={t("Sua conta")}
        description={t("Seus dados de acesso, preferências e atalhos de estudo.")}
        className="pb-0 md:pb-0"
      />

      {/* Identity card */}
      <section
        aria-labelledby="identidade"
        className="relative overflow-hidden rounded-3xl border bg-card p-5 shadow-soft sm:p-7"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 size-64 rounded-full bg-gradient-brand opacity-10 blur-3xl"
        />
        <div className="relative flex flex-col items-start gap-5 sm:flex-row sm:items-center">
          <Avatar className="size-16 sm:size-20">
            <AvatarFallback className="bg-gradient-brand text-lg font-semibold text-white sm:text-2xl">
              {initials(user.name)}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <h2 id="identidade" className="truncate text-xl font-semibold tracking-tight">
              {user.name}
            </h2>
            <p className="mt-1 flex min-w-0 items-center gap-1.5 text-sm text-muted-foreground">
              <Mail className="size-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{user.email}</span>
            </p>
            <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
              <UserRound className="size-3" aria-hidden="true" />
              {user.role === "admin" ? t("Conta de administrador") : t("Conta de aluno")}
            </p>
          </div>
        </div>

        <dl className="relative mt-6 grid grid-cols-2 gap-3 border-t pt-6 sm:grid-cols-4">
          {[
            [t("Aulas concluídas"), String(progress.stats.lessonsCompleted)],
            [t("Cursos concluídos"), String(progress.stats.coursesCompleted)],
            [t("Cursos ativos"), String(progress.courses.length - completed.length)],
            [t("Dias seguidos"), String(progress.stats.streakDays)],
          ].map(([label, value]) => (
            <div key={label} className="rounded-xl bg-muted/50 p-3">
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="mt-0.5 font-mono text-lg font-semibold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* Shortcuts */}
      <section aria-labelledby="atalhos" className="space-y-4">
        <h2 id="atalhos">{t("Atalhos")}</h2>
        <Stagger className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" stagger={0.05}>
          {[
            {
              href: "/inicio",
              label: t("Continuar estudando"),
              description: progress.continue ? progress.continue.lessonTitle : t("Explore o catálogo"),
              icon: House,
            },
            { href: "/cursos", label: t("Catálogo de cursos"), description: t("Buscar, filtrar e matricular-se"), icon: BookOpen },
            {
              href: "/certificados",
              label: t("Meus certificados"),
              description:
                completed.length === 1
                  ? t("{n} conquistado", { n: completed.length })
                  : t("{n} conquistados", { n: completed.length }),
              icon: Award,
            },
          ].map(({ href, label, description, icon: Icon }) => (
            <StaggerItem key={href} className="sm:last:col-span-2 lg:last:col-span-1">
              <Link
                href={href}
                className="group flex h-full items-center gap-4 rounded-2xl border bg-card p-4 shadow-soft transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lifted"
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground transition-colors group-hover:bg-focus-soft group-hover:text-focus-strong">
                  <Icon className="size-[18px]" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">{label}</span>
                  <span className="block truncate text-sm text-muted-foreground">{description}</span>
                </span>
              </Link>
            </StaggerItem>
          ))}
        </Stagger>
      </section>

      {/* Completed courses */}
      <section aria-labelledby="concluidos" className="space-y-4">
        <h2 id="concluidos">{t("Cursos concluídos")}</h2>
        {completed.length > 0 ? (
          <Stagger className="space-y-3" stagger={0.05}>
            {completed.map((c) => {
              const tk = getTrack(c.track.slug);
              return (
                <StaggerItem key={c.id}>
                  <div
                    className={cn(
                      tk.scope,
                      "flex flex-wrap items-center gap-3 rounded-2xl border bg-card p-4 shadow-soft sm:gap-4 sm:p-5",
                    )}
                  >
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-track-gradient text-white shadow-glow">
                      <GraduationCap className="size-[18px]" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{c.title}</p>
                      <p className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                        <TrackBadge track={tk.slug} />
                        <span className="inline-flex items-center gap-1">
                          <CalendarDays className="size-3" aria-hidden="true" />
                          {formatDate(locale, c.progress.completedAt!, { dateStyle: "medium" })}
                        </span>
                      </p>
                    </div>
                    <Link
                      href={`/cursos/${c.slug}`}
                      className="shrink-0 text-sm font-medium text-track-strong hover:underline"
                    >
                      {t("Revisar")}
                    </Link>
                  </div>
                </StaggerItem>
              );
            })}
          </Stagger>
        ) : (
          <p className="rounded-2xl border border-dashed bg-card/50 p-6 text-center text-sm text-muted-foreground">
            {t("Nenhum curso concluído ainda — continue estudando e sua conquista aparece aqui.")}
          </p>
        )}
      </section>

      {/* Preferences */}
      <section aria-labelledby="preferencias" className="space-y-4">
        <h2 id="preferencias">{t("Preferências")}</h2>
        <div className="flex flex-col gap-6 rounded-2xl border bg-card p-5 shadow-soft sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="min-w-0">
            <p className="text-sm font-semibold">{t("Aparência")}</p>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {t("Escolha entre tema claro, escuro ou acompanhar o sistema.")}
            </p>
          </div>
          <ThemePicker />
        </div>
        <div className="flex flex-col gap-6 rounded-2xl border bg-card p-5 shadow-soft sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="min-w-0">
            <p className="text-sm font-semibold">{t("Idioma")}</p>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {t("Idioma da interface e do conteúdo dos cursos.")}
            </p>
          </div>
          <LocalePicker />
        </div>
        <div className="flex flex-col gap-4 rounded-2xl border bg-card p-5 shadow-soft sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="min-w-0">
            <p className="text-sm font-semibold">{t("Sessão")}</p>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {t("Encerra a sessão neste dispositivo; o login é necessário para voltar.")}
            </p>
          </div>
          <SignOutButton />
        </div>
      </section>
    </div>
  );
}
