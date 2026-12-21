"use client";

import { AlertCircle, ArrowUp, Clock, MessageCircleQuestion, ShieldCheck, Square, X } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useT } from "@/i18n/client";
import { cn } from "@/lib/utils";
import { TUTOR_MAX_MESSAGE_CHARS } from "@/server/ai/tutor-types";

import { TutorAvatar, TutorMessageView } from "./tutor-message";
import type { ChatError, useTutorChat } from "./use-tutor-chat";

type Chat = ReturnType<typeof useTutorChat>;

function formatRetry(seconds?: number): string | null {
  if (!seconds) return null;
  if (seconds < 60) return `${seconds} s`;
  if (seconds < 3600) return `${Math.ceil(seconds / 60)} min`;
  return `${Math.round(seconds / 3600)} h`;
}

function ErrorBanner({ error, onDismiss }: { error: ChatError; onDismiss: () => void }) {
  const t = useT();
  const limited = ["RATE_LIMITED", "TUTOR_BUSY", "MODEL_BUSY", "DAILY_CAP_REACHED", "DEMO_TUTOR_LIMIT"].includes(error.code);
  const retry = formatRetry(error.retryAfterSeconds);
  const Icon = limited ? Clock : AlertCircle;
  return (
    <div
      role="alert"
      className={cn(
        "mx-4 mb-2 flex items-start gap-2.5 rounded-xl border px-3 py-2.5 text-sm",
        limited
          ? "border-amber-500/30 bg-amber-500/10 text-amber-900 dark:text-amber-200"
          : "border-destructive/30 bg-destructive/10 text-destructive",
      )}
    >
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div className="min-w-0 flex-1">
        {/* Server messages arrive localized; t() also covers client-side (pt source) messages. */}
        <p className="font-medium">{t(error.message)}</p>
        {limited && retry && error.code !== "DAILY_CAP_REACHED" && error.code !== "DEMO_TUTOR_LIMIT" && (
          <p className="mt-0.5 text-xs opacity-80">{t("Disponível novamente em cerca de {retry}.", { retry })}</p>
        )}
      </div>
      <button
        type="button"
        onClick={onDismiss}
        className="-m-1 rounded-md p-1 opacity-70 hover:opacity-100 focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
        aria-label={t("Fechar aviso")}
      >
        <X className="size-3.5" />
      </button>
    </div>
  );
}

function EmptyState({
  courseTitle,
  global,
  starterQuestions,
  onPick,
  disabled,
}: {
  courseTitle: string;
  global: boolean;
  starterQuestions: string[];
  onPick: (q: string) => void;
  disabled: boolean;
}) {
  const t = useT();
  return (
    <div className="flex flex-1 flex-col justify-end gap-5 px-4 pt-6 pb-2">
      <div className="relative overflow-hidden rounded-2xl border bg-card p-4 shadow-xs">
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-track-wash" />
        <div className="relative flex items-start gap-3">
          <TutorAvatar className="size-10" />
          <div className="min-w-0">
            <p className="font-medium">{global ? t("Olá! Sou o tutor dos seus cursos.") : t("Olá! Sou o tutor deste curso.")}</p>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              {global ? (
                <>
                  {t("Pergunte sobre")}{" "}
                  <span className="font-medium text-foreground">{t("qualquer curso em que você está matriculado")}</span>.{" "}
                  {t("Eu encontro as aulas certas, respondo só com o que está nelas e mostro de qual aula e curso veio cada resposta.")}
                </>
              ) : (
                <>
                  {t("Pergunte qualquer coisa sobre")} <span className="font-medium text-foreground">{courseTitle}</span>.{" "}
                  {t("Eu respondo só com o que está nas aulas e mostro de qual aula veio cada resposta.")}
                </>
              )}
            </p>
          </div>
        </div>
      </div>

      {starterQuestions.length > 0 && (
        <div>
          <p className="mb-2 flex items-center gap-1.5 px-1 text-xs font-medium tracking-wide text-muted-foreground uppercase">
            <MessageCircleQuestion className="size-3.5" aria-hidden />
            {t("Sugestões para começar")}
          </p>
          <ul className="flex flex-col gap-2">
            {starterQuestions.map((q) => (
              <li key={q}>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => onPick(q)}
                  className="w-full rounded-xl border bg-background px-3.5 py-2.5 text-left text-sm leading-snug transition-colors hover:border-focus/40 hover:bg-focus-soft/60 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none disabled:opacity-50"
                >
                  {q}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function HistorySkeleton() {
  const t = useT();
  return (
    <div className="flex flex-1 flex-col justify-end gap-4 px-4 py-4" aria-label={t("Carregando conversa")}>
      <Skeleton className="ml-auto h-9 w-2/3 rounded-2xl" />
      <div className="flex gap-2.5">
        <Skeleton className="size-8 rounded-full" />
        <Skeleton className="h-20 flex-1 rounded-2xl" />
      </div>
      <Skeleton className="ml-auto h-9 w-1/2 rounded-2xl" />
    </div>
  );
}

export function TutorChat({
  courseTitle,
  global = false,
  starterQuestions,
  currentLessonId,
  chat,
  onNavigate,
}: {
  courseTitle: string;
  /** Global tutor: header/empty-state copy and citation chips that name the course. */
  global?: boolean;
  starterQuestions: string[];
  currentLessonId?: string;
  chat: Chat;
  onNavigate: () => void;
}) {
  const t = useT();
  const { messages, status, error, setError, send, stop } = chat;
  const [draft, setDraft] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const stickToBottom = useRef(true);
  const streaming = status === "streaming";
  const tooLong = draft.trim().length > TUTOR_MAX_MESSAGE_CHARS;
  const canSend = draft.trim().length > 0 && !tooLong && !streaming;

  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (el && stickToBottom.current) el.scrollTop = el.scrollHeight;
  }, [messages, status]);

  useEffect(() => {
    const timer = setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 250);
    return () => clearTimeout(timer);
  }, []);

  const submit = async (text: string) => {
    if (!text.trim() || streaming) return;
    stickToBottom.current = true;
    setDraft("");
    const restore = await send(text);
    if (restore) setDraft((d) => d || restore);
    inputRef.current?.focus({ preventScroll: true });
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      if (canSend) void submit(draft);
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex shrink-0 items-center gap-3 border-b px-4 py-3 pr-12">
        <TutorAvatar className="size-9" />
        <div className="min-w-0">
          <p className="text-sm leading-tight font-semibold">{global ? t("Tutor dos seus cursos") : t("Tutor do curso")}</p>
          <p className="truncate text-xs text-muted-foreground">{courseTitle}</p>
        </div>
      </header>

      <div
        ref={scrollRef}
        onScroll={(e) => {
          const el = e.currentTarget;
          stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
        }}
        className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain"
        aria-live="polite"
        aria-relevant="additions"
      >
        {status === "loading-history" && messages.length === 0 ? (
          <HistorySkeleton />
        ) : messages.length === 0 ? (
          <EmptyState
            courseTitle={courseTitle}
            global={global}
            starterQuestions={starterQuestions}
            onPick={(q) => void submit(q)}
            disabled={streaming}
          />
        ) : (
          <ol className="mt-auto flex flex-col gap-4 px-4 py-4">
            {messages.map((m) => (
              <li key={m.id}>
                <TutorMessageView message={m} currentLessonId={currentLessonId} showCourse={global} onNavigate={onNavigate} />
              </li>
            ))}
          </ol>
        )}
      </div>

      {error && <ErrorBanner error={error} onDismiss={() => setError(null)} />}

      <form
        className="shrink-0 border-t bg-background/60 px-3 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur"
        onSubmit={(e) => {
          e.preventDefault();
          if (canSend) void submit(draft);
        }}
      >
        <div
          className={cn(
            "flex items-end gap-2 rounded-2xl border bg-background p-1.5 pl-3 shadow-xs transition-colors focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/30 dark:bg-input/30",
            tooLong && "border-destructive focus-within:border-destructive focus-within:ring-destructive/20",
          )}
        >
          <label htmlFor="tutor-input" className="sr-only">
            {t("Sua pergunta")}
          </label>
          <textarea
            id="tutor-input"
            ref={inputRef}
            rows={1}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder={t("Pergunte sobre as aulas…")}
            aria-invalid={tooLong || undefined}
            aria-describedby="tutor-hint"
            className="field-sizing-content max-h-40 min-h-9 flex-1 resize-none bg-transparent py-2 text-base leading-snug outline-none placeholder:text-muted-foreground md:text-sm"
          />
          {streaming ? (
            <Button type="button" size="icon" variant="secondary" onClick={stop} aria-label={t("Parar resposta")} className="size-9 rounded-xl">
              <Square className="size-3.5 fill-current" />
            </Button>
          ) : (
            <Button type="submit" size="icon" disabled={!canSend} aria-label={t("Enviar pergunta")} className="size-9 rounded-xl">
              <ArrowUp className="size-4" />
            </Button>
          )}
        </div>
        <div id="tutor-hint" className="mt-2 flex items-center justify-between gap-2 px-1 text-[11px] text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <ShieldCheck className="size-3" aria-hidden />
            {t("Responde só com o conteúdo das aulas")}
          </span>
          {draft.length > TUTOR_MAX_MESSAGE_CHARS * 0.8 ? (
            <span className={cn("font-mono tabular-nums", tooLong && "font-semibold text-destructive")}>
              {draft.trim().length}/{TUTOR_MAX_MESSAGE_CHARS}
            </span>
          ) : (
            <span className="hidden sm:inline">{t("Enter envia · Shift+Enter quebra linha")}</span>
          )}
        </div>
      </form>
    </div>
  );
}
