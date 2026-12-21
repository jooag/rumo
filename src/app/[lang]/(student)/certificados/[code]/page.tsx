import { Award } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { formatDuration } from "@/components/course/labels";
import { LogoMark } from "@/components/layout/logo";
import { getTrack } from "@/components/layout/tracks";
import { PrintButton } from "@/components/layout/print-button";
import { buttonVariants } from "@/components/ui/button";
import { formatDate } from "@/i18n/format";
import { getLocale, getT } from "@/i18n/server";
import { cn } from "@/lib/utils";
import { requirePageUser } from "@/server/auth/guards";
import { getCertificateByCode } from "@/server/services/progress";

export const instant = false;

/**
 * Shape check only (RUMO-XXXX-XXXX, case-insensitive): the parameterized DB
 * lookup is the real gate. The seed historically emitted base-36 codes
 * (0/O/1/I included); new codes use a Crockford-ish alphabet, so both pass.
 */
const CODE_RE = /^RUMO-[A-Z0-9]{4}-[A-Z0-9]{4}$/i;

export async function generateMetadata({ params }: PageProps<"/[lang]/certificados/[code]">): Promise<Metadata> {
  const [{ code }, t] = await Promise.all([params, getT()]);
  const title = CODE_RE.test(code) ? t("Certificado {code}", { code }) : t("Certificado");
  return { title, robots: { index: false, follow: false } };
}

/**
 * Printable certificate. Access: any signed-in user — codes are meant to be
 * shared for verification, and the student area is behind auth anyway. A
 * signed-in visitor who is not the owner sees the same public document
 * (student name, course, track, date, code) and nothing private.
 */
export default async function CertificatePage({ params }: PageProps<"/[lang]/certificados/[code]">) {
  const [{ code }, { user }, t, locale] = await Promise.all([params, requirePageUser(), getT(), getLocale()]);
  if (!CODE_RE.test(code)) notFound();

  const cert = await getCertificateByCode(code);
  if (!cert) notFound();

  const track = getTrack(cert.trackSlug);
  const issued = formatDate(locale, cert.issuedAt, { dateStyle: "long" });
  const isOwner = cert.ownerId === user.id;

  return (
    <div className={cn(track.scope, "space-y-6 print:block print:space-y-0")}>
      {/* Screen-only toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <nav aria-label={t("Certificados")} className="text-sm text-muted-foreground">
          <Link href="/certificados" className="hover:text-foreground">
            {t("← Meus certificados")}
          </Link>
        </nav>
        <div className="flex items-center gap-2">
          {isOwner && (
            <Link
              href={`/cursos/${cert.courseSlug}`}
              className={cn(buttonVariants({ variant: "outline" }), "h-9 rounded-xl px-4 text-sm")}
            >
              {t("Revisar curso")}
            </Link>
          )}
          <PrintButton />
        </div>
      </div>

      {/* The certificate document */}
      <article
        aria-label={t("Certificado de conclusão")}
        className="relative mx-auto w-full max-w-3xl overflow-hidden rounded-3xl border bg-card shadow-lifted print:max-w-none print:rounded-none print:border print:border-border print:shadow-none"
      >
          {/* Track gradient header band */}
          <div className="relative flex items-center justify-between gap-4 bg-track-gradient px-6 py-5 text-white sm:px-10">
            <div aria-hidden="true" className="absolute inset-0 bg-grid text-white opacity-25" />
            <div className="relative flex items-center gap-3">
              <span className="flex size-10 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/30 backdrop-blur-sm">
                <Award className="size-5" aria-hidden="true" />
              </span>
              <div>
                <p className="text-[11px] font-medium tracking-[0.18em] text-white/75 uppercase">
                  {t("Certificado de conclusão")}
                </p>
                <p className="text-sm font-semibold">Rumo</p>
              </div>
            </div>
            <LogoMark className="relative size-8" />
          </div>

          <div className="relative space-y-8 px-6 py-10 text-center sm:px-12 sm:py-14">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-track-wash print:hidden"
            />
            <div className="relative space-y-3">
              <p className="text-xs font-medium tracking-[0.18em] text-track-strong uppercase">
                {t("Certificamos que")}
              </p>
              <h1 className="text-2xl font-semibold tracking-tight text-balance sm:text-4xl">
                {cert.studentName}
              </h1>
              <p className="mx-auto max-w-xl text-sm text-pretty text-muted-foreground sm:text-base">
                {t("concluiu com êxito o curso")}
              </p>
              <p className="text-xl font-semibold tracking-tight text-balance text-track-strong sm:text-2xl">
                {cert.courseTitle}
              </p>
            </div>

            <div className="mx-auto flex max-w-md items-center justify-center gap-2">
              <span className="h-px w-10 bg-border" aria-hidden="true" />
              <span className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                {t("Trilha {name}", { name: track.name })}
              </span>
              <span className="h-px w-10 bg-border" aria-hidden="true" />
            </div>

            <dl className="mx-auto grid max-w-xl grid-cols-2 gap-4 text-left sm:grid-cols-4">
              {[
                [t("Trilha"), track.name],
                [t("Emissão"), issued],
                [t("Carga horária"), formatDuration(cert.durationMin, locale)],
                [t("Aulas"), String(cert.lessonCount)],
              ].map(([k, v]) => (
                <div key={k} className="rounded-xl bg-muted/50 p-3 text-center">
                  <dt className="text-[11px] text-muted-foreground">{k}</dt>
                  <dd className="mt-0.5 text-sm font-semibold">{v}</dd>
                </div>
              ))}
            </dl>

            {/* Verification footer */}
            <div className="space-y-4 border-t pt-8">
              <div className="flex flex-col items-center gap-1">
                <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                  {t("Código de verificação")}
                </p>
                <p className="font-mono text-lg font-semibold tracking-[0.2em] text-foreground sm:text-xl">
                  {cert.code}
                </p>
              </div>
              <p className="text-xs text-pretty text-muted-foreground">
                {cert.lessonCount === 1
                  ? t("{n} aula concluída · Emitido em {date}", { n: cert.lessonCount, date: issued })
                  : t("{n} aulas concluídas · Emitido em {date}", { n: cert.lessonCount, date: issued })}
              </p>
            </div>
          </div>
        </article>

      <p className="text-center text-xs text-muted-foreground print:hidden">
        {t("Dica: no diálogo de impressão, ative “gráficos de fundo” para manter as cores da trilha.")}
      </p>
    </div>
  );
}

