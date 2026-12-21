import { Award, ChevronRight, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { EmptyState } from "@/components/layout/empty-state";
import { Stagger, StaggerItem } from "@/components/layout/motion";
import { PageHeader } from "@/components/layout/page-header";
import { getTrack } from "@/components/layout/tracks";
import { buttonVariants } from "@/components/ui/button";
import type { Locale } from "@/i18n/config";
import { formatDate } from "@/i18n/format";
import { getLocale, getT } from "@/i18n/server";
import type { T } from "@/i18n/translate";
import { cn } from "@/lib/utils";
import { requirePageUser } from "@/server/auth/guards";
import { listMyCertificates, type CertificateItem } from "@/server/services/progress";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("Certificados") };
}
// Behind an auth-gated (blocking) layout: instant-navigation validation would render it without
// cookies and hit the login redirect, so it is opted out explicitly.
export const instant = false;

export default async function CertificadosPage() {
  const [{ user }, t, locale] = await Promise.all([requirePageUser(), getT(), getLocale()]);
  const certificates = await listMyCertificates(user.id);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow={t("Suas conquistas")}
        title={
          <>
            {t("Certificados")}<span className="text-gradient-brand">.</span>
          </>
        }
        description={t("Cada curso concluído emite um certificado com código de verificação — abra para imprimir ou compartilhar.")}
        className="pb-0 md:pb-0"
      />

      {certificates.length === 0 ? (
        <EmptyState
          icon={Award}
          title={t("Nenhum certificado ainda")}
          description={t("Conclua todas as aulas de um curso e seu certificado aparece aqui, pronto para imprimir.")}
          action={
            <Link href="/cursos" className={cn(buttonVariants({ size: "lg" }), "h-11 rounded-xl px-5")}>
              {t("Explorar cursos")}
            </Link>
          }
        />
      ) : (
        <>
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {certificates.length === 1
              ? t("{n} certificado emitido", { n: certificates.length })
              : t("{n} certificados emitidos", { n: certificates.length })}
          </p>
          <Stagger className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" stagger={0.06}>
            {certificates.map((cert) => (
              <StaggerItem key={cert.code} className="sm:last:col-span-2 lg:last:col-span-1">
                <CertificateTile cert={cert} t={t} locale={locale} />
              </StaggerItem>
            ))}
          </Stagger>
        </>
      )}
    </div>
  );
}

function CertificateTile({ cert, t, locale }: { cert: CertificateItem; t: T; locale: Locale }) {
  const track = getTrack(cert.trackSlug);
  const Icon = track.icon;
  return (
    <Link
      href={`/certificados/${cert.code}`}
      className={cn(
        track.scope,
        "group relative flex h-full flex-col overflow-hidden rounded-2xl border bg-card shadow-soft transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lifted",
      )}
    >
      <div className="relative flex items-center gap-3 bg-track-gradient p-5 text-white">
        <div aria-hidden="true" className="absolute inset-0 bg-grid text-white opacity-30" />
        <span className="relative flex size-10 shrink-0 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/30 backdrop-blur-sm">
          <Icon className="size-5" aria-hidden="true" />
        </span>
        <div className="relative min-w-0">
          <p className="text-[11px] font-medium tracking-wide text-white/75 uppercase">{t("Trilha {name}", { name: track.name })}</p>
          <p className="truncate text-sm font-semibold">{cert.courseTitle}</p>
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-4 p-5">
        <div className="flex items-start gap-2.5">
          <Award className="mt-0.5 size-4 shrink-0 text-track-strong" aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">{t("Emitido em")}</p>
            <p className="text-sm font-medium">{formatDate(locale, cert.issuedAt)}</p>
          </div>
        </div>
        <div className="flex items-start gap-2.5">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-track-strong" aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">{t("Código de verificação")}</p>
            <p className="font-mono text-sm font-semibold tracking-wider">{cert.code}</p>
          </div>
        </div>
        <span className="mt-auto inline-flex items-center gap-1 border-t pt-4 text-sm font-medium text-track-strong">
          {t("Ver e imprimir")}
          <ChevronRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </span>
      </div>
    </Link>
  );
}
