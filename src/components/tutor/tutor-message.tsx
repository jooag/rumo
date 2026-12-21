"use client";

import { BookOpen, Quote, SearchX, Sparkles } from "lucide-react";
import Link from "next/link";
import Markdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { remarkHtmlAsText } from "@/components/lesson/markdown";

import { useT } from "@/i18n/client";
import { cn } from "@/lib/utils";

import type { ChatMessage } from "./use-tutor-chat";

/* eslint-disable @typescript-eslint/no-unused-vars -- `node` is destructured out so it is not spread onto DOM elements */
/** Compact markdown for chat bubbles. Raw HTML shows as text (remarkHtmlAsText) and never renders (skipHtml). */
const components: Components = {
  p: ({ node: _n, ...p }) => <p className="my-2 leading-relaxed first:mt-0 last:mb-0" {...p} />,
  ul: ({ node: _n, ...p }) => <ul className="my-2 list-disc space-y-1 pl-5 marker:text-muted-foreground" {...p} />,
  ol: ({ node: _n, ...p }) => (
    <ol className="my-2 list-decimal space-y-1 pl-5 marker:font-mono marker:text-xs marker:text-muted-foreground" {...p} />
  ),
  li: ({ node: _n, ...p }) => <li className="pl-0.5 leading-relaxed" {...p} />,
  strong: ({ node: _n, ...p }) => <strong className="font-semibold text-foreground" {...p} />,
  h1: ({ node: _n, ...p }) => <p className="mt-3 mb-1 font-semibold" {...p} />,
  h2: ({ node: _n, ...p }) => <p className="mt-3 mb-1 font-semibold" {...p} />,
  h3: ({ node: _n, ...p }) => <p className="mt-3 mb-1 font-semibold" {...p} />,
  a: ({ node: _n, ...p }) => <a className="font-medium underline underline-offset-4" target="_blank" rel="noopener noreferrer nofollow" {...p} />,
  code: ({ node: _n, className, ...p }) => (
    <code className={cn("rounded bg-background/70 px-1 py-0.5 font-mono text-[0.85em]", className)} {...p} />
  ),
  pre: ({ node: _n, ...p }) => (
    <pre className="my-2 overflow-x-auto rounded-lg border bg-background/70 p-3 text-xs [&>code]:bg-transparent [&>code]:p-0" {...p} />
  ),
  table: ({ node: _n, ...p }) => (
    <div className="my-2 overflow-x-auto">
      <table className="w-full border-collapse text-xs [&_td]:border [&_td]:px-2 [&_td]:py-1 [&_th]:border [&_th]:px-2 [&_th]:py-1" {...p} />
    </div>
  ),
};
/* eslint-enable @typescript-eslint/no-unused-vars */

export function TutorAvatar({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid size-8 shrink-0 place-items-center rounded-full bg-gradient-focus text-white shadow-sm ring-2 ring-background",
        className,
      )}
    >
      <Sparkles className="size-4" />
    </span>
  );
}

function TypingDots() {
  const t = useT();
  return (
    <span className="inline-flex items-center gap-1" aria-label={t("O tutor está lendo as aulas")}>
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="size-1.5 animate-bounce rounded-full bg-muted-foreground/60 motion-reduce:animate-none"
          style={{ animationDelay: `${i * 150}ms` }}
        />
      ))}
    </span>
  );
}

export function TutorMessageView({
  message,
  currentLessonId,
  showCourse = false,
  onNavigate,
}: {
  message: ChatMessage;
  currentLessonId?: string;
  /** Global tutor: citations can come from several courses, so name the course too. */
  showCourse?: boolean;
  onNavigate?: () => void;
}) {
  const t = useT();
  if (message.role === "user") {
    return (
      <div className="flex justify-end pl-10">
        <div className="rounded-2xl rounded-br-md bg-primary px-3.5 py-2 text-sm leading-relaxed whitespace-pre-wrap text-primary-foreground shadow-sm">
          {message.content}
        </div>
      </div>
    );
  }

  if (message.refused) {
    return (
      <div className="flex gap-2.5 pr-6">
        <TutorAvatar />
        <div
          role="note"
          className="flex-1 rounded-2xl rounded-tl-md border border-dashed border-amber-500/40 bg-amber-500/[0.06] px-3.5 py-3 text-sm dark:border-amber-400/30 dark:bg-amber-400/[0.06]"
        >
          <div className="flex items-start gap-2">
            <SearchX className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden />
            <div>
              {/* Refusals are fixed phrases: one stored in Portuguese is shown in the current language. */}
              <p className="font-medium text-foreground">{t(message.content)}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {showCourse
                  ? t("Eu só respondo com base nas aulas dos cursos em que você está matriculado. Tente reformular a pergunta ou perguntar sobre um tema das aulas.")
                  : t("Eu só respondo com base nas aulas deste curso. Tente reformular a pergunta ou perguntar sobre um tema das aulas.")}
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const waiting = message.pending && message.content.length === 0;
  const quotes = message.citations.filter((c) => c.quote);

  return (
    <div className="flex gap-2.5 pr-6">
      <TutorAvatar />
      <div className="min-w-0 flex-1">
        <div
          className={cn(
            "rounded-2xl rounded-tl-md border bg-card px-3.5 py-2.5 text-sm text-card-foreground shadow-xs",
            message.pending && "border-dashed",
          )}
          aria-busy={message.pending || undefined}
        >
          {waiting ? (
            <div className="flex items-center gap-2 py-1 text-xs text-muted-foreground">
              <TypingDots />
              {t("Lendo as aulas…")}
            </div>
          ) : (
            <div className="break-words">
              <Markdown remarkPlugins={[remarkGfm, remarkHtmlAsText]} components={components} skipHtml>
                {message.content}
              </Markdown>
              {message.pending && (
                <span className="ml-0.5 inline-block h-4 w-1.5 translate-y-0.5 animate-pulse rounded-sm bg-foreground/40 motion-reduce:animate-none" />
              )}
            </div>
          )}
        </div>

        {message.pending && !waiting && (
          <p className="mt-1.5 pl-1 text-[11px] text-muted-foreground">{t("Conferindo as fontes nas aulas…")}</p>
        )}

        {!message.pending && message.citations.length > 0 && (
          <div className="mt-2 space-y-2">
            <ul className="flex flex-wrap gap-1.5" aria-label={t("Fontes")}>
              {message.citations.map((c) => {
                const current = c.lessonId === currentLessonId;
                return (
                  <li key={c.lessonId}>
                    <Link
                      href={`/cursos/${c.courseSlug}/aulas/${c.lessonId}`}
                      onClick={onNavigate}
                      title={c.quote ? `“${c.quote}”` : undefined}
                      className={cn(
                        "inline-flex max-w-full items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
                        "bg-background hover:border-foreground/20 hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
                        current && "border-focus/40 bg-focus-soft text-focus-strong",
                      )}
                    >
                      <BookOpen className="size-3.5 shrink-0" aria-hidden />
                      {showCourse && c.courseTitle ? (
                        <span className="flex min-w-0 flex-col leading-tight">
                          <span className="truncate">{t("Aula: {title}", { title: c.lessonTitle })}</span>
                          <span className="truncate text-[10.5px] font-normal opacity-70">{c.courseTitle}</span>
                        </span>
                      ) : (
                        <span className="truncate">{t("Aula: {title}", { title: c.lessonTitle })}</span>
                      )}
                      {current && <span className="shrink-0 text-[10px] font-normal opacity-80">{t("· atual")}</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
            {quotes.length > 0 && (
              <details className="group rounded-xl text-xs text-muted-foreground">
                <summary className="inline-flex cursor-pointer list-none items-center gap-1 rounded-md px-1 py-0.5 hover:text-foreground [&::-webkit-details-marker]:hidden">
                  <Quote className="size-3" aria-hidden />
                  <span className="group-open:hidden">{t("Ver trechos citados")}</span>
                  <span className="hidden group-open:inline">{t("Ocultar trechos")}</span>
                </summary>
                <ul className="mt-1.5 space-y-1.5">
                  {quotes.map((c) => (
                    <li key={c.lessonId} className="rounded-lg border-l-2 border-focus/50 bg-muted/50 px-2.5 py-1.5">
                      <span className="italic">“{c.quote}”</span>
                      <span className="mt-0.5 block text-[11px] font-medium text-foreground/70">
                        {c.lessonTitle}
                        {showCourse && c.courseTitle && <span className="font-normal"> · {c.courseTitle}</span>}
                      </span>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
