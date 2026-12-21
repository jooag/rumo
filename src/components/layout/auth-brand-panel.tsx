"use client";

import { Sparkles } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";

import { useT } from "@/i18n/client";
import { cn } from "@/lib/utils";

import { Logo } from "./logo";
import { TRACK_ORDER, TRACKS } from "./tracks";

const progress = { flow: 100, focus: 62, mastery: 18 } as const;

/** Desktop-only brand side of the auth screens: the Flow → Focus → Mastery journey. */
export function AuthBrandPanel() {
  const reduceMotion = useReducedMotion();
  const tr = useT();
  return (
    <div className="dark relative isolate flex h-full flex-col overflow-hidden bg-[oklch(0.15_0.02_270)] p-10 text-white xl:p-14">
      {/* Ambient track glows */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -top-32 -left-24 size-[28rem] rounded-full bg-flow/25 blur-3xl" />
        <div className="absolute top-1/3 -right-32 size-[30rem] rounded-full bg-focus/30 blur-3xl" />
        <div className="absolute -bottom-40 left-1/4 size-[26rem] rounded-full bg-mastery/20 blur-3xl" />
        <div className="absolute inset-0 bg-grid text-white opacity-40 [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]" />
      </div>

      <Logo href={null} size="md" className="text-white" />

      <div className="my-auto max-w-md py-12">
        <motion.p
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="mb-4 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-white/85 ring-1 ring-white/15 backdrop-blur"
        >
          <Sparkles className="size-3.5" aria-hidden="true" />
          {tr("Com tutor de IA que cita as aulas")}
        </motion.p>
        <motion.h2
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.05 }}
          className="text-4xl leading-[1.1] font-semibold tracking-tight text-balance xl:text-5xl"
        >
          {tr("Aprenda em trilhas,")}{" "}
          <span className="text-gradient-brand">{tr("do primeiro passo à maestria.")}</span>
        </motion.h2>
        <motion.p
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.12 }}
          className="mt-4 text-base text-pretty text-white/70"
        >
          {tr("Três trilhas, um caminho claro. Acompanhe seu progresso aula a aula e tire dúvidas a qualquer momento.")}
        </motion.p>

        <ol className="mt-10 space-y-3" aria-label={tr("As três trilhas")}>
          {TRACK_ORDER.map((slug, i) => {
            const t = TRACKS[slug];
            const Icon = t.icon;
            return (
              <motion.li
                key={slug}
                initial={{ opacity: 0, x: -16 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.5, delay: 0.25 + i * 0.1, ease: [0.22, 1, 0.36, 1] }}
                className={cn(
                  t.scope,
                  "flex items-center gap-4 rounded-2xl bg-white/[0.06] p-4 ring-1 ring-white/10 backdrop-blur-md",
                )}
                style={{ marginLeft: `${i * 1.5}rem` }}
              >
                <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-track-gradient shadow-glow">
                  <Icon className="size-5 text-white" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{t.name}</span>
                  <span className="block truncate text-sm text-white/65">{tr(t.tagline)}</span>
                </span>
                <span className="hidden h-1.5 w-16 overflow-hidden rounded-full bg-white/10 xl:block" aria-hidden="true">
                  <motion.span
                    className="block h-full rounded-full bg-track-gradient"
                    initial={{ width: 0 }}
                    animate={{ width: `${progress[slug]}%` }}
                    transition={
                      reduceMotion
                        ? { duration: 0 }
                        : { duration: 1, delay: 0.6 + i * 0.12, ease: [0.22, 1, 0.36, 1] }
                    }
                  />
                </span>
              </motion.li>
            );
          })}
        </ol>
      </div>

      <p className="text-xs text-white/50">
        {tr("Rumo · Projeto demonstrativo com dados fictícios.")}
      </p>
    </div>
  );
}
