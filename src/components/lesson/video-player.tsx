import { Clapperboard, ScrollText } from "lucide-react";

import { getT } from "@/i18n/server";

import { toSafeYouTubeEmbed } from "./video-embed";

/** Allowlisted YouTube embed, or a "vídeo em breve" card pointing to the transcript below. */
export async function VideoPlayer({ url, title, durationMin }: { url: string | null; title: string; durationMin: number }) {
  const t = await getT();
  const src = toSafeYouTubeEmbed(url);
  if (src) {
    return (
      <div className="relative aspect-video overflow-hidden rounded-2xl border bg-black shadow-lifted">
        <iframe
          src={src}
          title={t("Vídeo: {title}", { title })}
          className="absolute inset-0 size-full"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
          loading="lazy"
          sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"
        />
      </div>
    );
  }
  return (
    <div className="relative isolate flex aspect-video flex-col items-center justify-center overflow-hidden rounded-2xl border bg-track-gradient p-6 text-center text-white shadow-lifted">
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-grid opacity-30" />
      <div aria-hidden="true" className="absolute -top-20 -left-20 -z-10 size-72 rounded-full bg-white/20 blur-3xl" />
      <div aria-hidden="true" className="absolute -right-16 -bottom-24 -z-10 size-72 rounded-full bg-black/20 blur-3xl" />
      <span className="flex size-14 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/30 backdrop-blur-sm sm:size-16">
        <Clapperboard className="size-7 sm:size-8" aria-hidden="true" />
      </span>
      <p className="mt-4 text-lg font-semibold tracking-tight sm:text-xl">{t("Vídeo em breve")}</p>
      <p className="mt-1 max-w-sm text-sm text-white/85">
        {t("Enquanto a gravação não fica pronta, a transcrição completa desta aula ({min} min) está logo abaixo.", {
          min: durationMin,
        })}
      </p>
      <a
        href="#transcricao"
        className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-full bg-white/95 px-4 text-sm font-medium text-neutral-900 shadow-sm transition-colors hover:bg-white"
      >
        <ScrollText className="size-4" aria-hidden="true" />
        {t("Ler transcrição")}
      </a>
    </div>
  );
}
