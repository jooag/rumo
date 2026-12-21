"use client";

import { AlertCircle, CheckCircle2, FileText, Loader2, PlayCircle, RefreshCw, Save, Sparkles } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { FormField } from "@/components/layout/form-field";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useLocale, useT } from "@/i18n/client";
import { lessonCreateSchema, lessonUpdateSchema, toYoutubeEmbedUrl } from "@/lib/admin-schemas";
import { cn } from "@/lib/utils";

import { adminApi } from "./api";
import { formatDateTime } from "./format";
import { MarkdownField } from "./markdown-field";
import type { EditorLesson, EditorModule } from "./types";

export type LessonSheetTarget = { kind: "create"; moduleId: string } | { kind: "edit"; lesson: EditorLesson } | null;

type Draft = {
  title: string;
  type: "text" | "video";
  contentMd: string;
  videoUrl: string;
  durationMin: string;
  moduleId: string;
};

function initialDraft(target: NonNullable<LessonSheetTarget>): Draft {
  if (target.kind === "create") {
    return { title: "", type: "text", contentMd: "", videoUrl: "", durationMin: "10", moduleId: target.moduleId };
  }
  const l = target.lesson;
  return {
    title: l.title,
    type: l.type,
    contentMd: l.contentMd,
    videoUrl: l.videoUrl ?? "",
    durationMin: String(l.durationMin),
    moduleId: l.moduleId,
  };
}

export function LessonSheet({
  target,
  modules,
  generating,
  onClose,
  onSaved,
  onRegenerate,
}: {
  target: LessonSheetTarget;
  modules: EditorModule[];
  /** Lesson ids whose AI summary is being regenerated. */
  generating: Set<string>;
  onClose: () => void;
  onSaved: (lessonId: string, contentChanged: boolean) => Promise<void>;
  onRegenerate: (lessonId: string) => Promise<void>;
}) {
  return (
    <Sheet open={target !== null} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="right" className="w-full gap-0 p-0 data-[side=right]:w-full sm:max-w-2xl data-[side=right]:sm:max-w-2xl">
        {target && (
          <LessonForm
            key={target.kind === "edit" ? target.lesson.id : `new-${target.moduleId}`}
            target={target}
            modules={modules}
            generating={generating}
            onClose={onClose}
            onSaved={onSaved}
            onRegenerate={onRegenerate}
          />
        )}
      </SheetContent>
    </Sheet>
  );
}

function LessonForm({
  target,
  modules,
  generating,
  onClose,
  onSaved,
  onRegenerate,
}: {
  target: NonNullable<LessonSheetTarget>;
  modules: EditorModule[];
  generating: Set<string>;
  onClose: () => void;
  onSaved: (lessonId: string, contentChanged: boolean) => Promise<void>;
  onRegenerate: (lessonId: string) => Promise<void>;
}) {
  const t = useT();
  const [draft, setDraft] = useState<Draft>(() => initialDraft(target));
  const [errors, setErrors] = useState<Partial<Record<keyof Draft | "form", string>>>({});
  const [pending, setPending] = useState(false);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const editing = target.kind === "edit" ? target.lesson : null;

  const videoEmbed = draft.videoUrl.trim() ? toYoutubeEmbedUrl(draft.videoUrl) : null;
  const videoId = videoEmbed?.split("/").pop();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const common = {
      title: draft.title,
      type: draft.type,
      contentMd: draft.contentMd,
      videoUrl: draft.type === "video" ? draft.videoUrl.trim() || null : null,
      durationMin: Number(draft.durationMin),
    };
    const parsed =
      target.kind === "create"
        ? lessonCreateSchema.safeParse({ ...common, moduleId: draft.moduleId })
        : lessonUpdateSchema.safeParse(
            draft.moduleId !== target.lesson.moduleId ? { ...common, moduleId: draft.moduleId } : common,
          );
    if (!parsed.success) {
      const next: typeof errors = {};
      for (const issue of parsed.error.issues) {
        const key = (issue.path[0] as keyof Draft) ?? "form";
        next[key] ??= t(issue.message);
      }
      setErrors(next);
      return;
    }
    setErrors({});
    setPending(true);
    try {
      const body = parsed.data; // videoUrl already normalized to the youtube-nocookie embed
      const { lesson } = await adminApi<{ lesson: { id: string } }>(
        target.kind === "create" ? "/lessons" : `/lessons/${target.lesson.id}`,
        { method: target.kind === "create" ? "POST" : "PATCH", body },
      );
      const contentChanged =
        target.kind === "create" || draft.title !== target.lesson.title || draft.contentMd !== target.lesson.contentMd;
      toast.success(target.kind === "create" ? t("Aula criada") : t("Aula salva"), {
        description: contentChanged ? t("O resumo de IA será atualizado em segundo plano.") : undefined,
      });
      await onSaved(lesson.id, contentChanged);
      onClose();
    } catch (err) {
      setErrors({ form: t((err as Error).message) });
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="flex h-full min-h-0 flex-col">
      <SheetHeader className="border-b px-5 py-4 pr-12">
        <SheetTitle className="text-lg font-semibold">{editing ? t("Editar aula") : t("Nova aula")}</SheetTitle>
        <SheetDescription>
          {editing
            ? t("Alterações no título ou no conteúdo atualizam o resumo de IA.")
            : t("A aula entra no fim do módulo escolhido.")}
        </SheetDescription>
      </SheetHeader>

      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5">
        {errors.form && (
          <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive">
            {errors.form}
          </div>
        )}

        <FormField
          label={t("Título")}
          value={draft.title}
          onChange={(e) => set("title", e.target.value)}
          error={errors.title}
          maxLength={160}
          disabled={pending}
          autoFocus={!editing}
          placeholder={t("Ex.: Como um LLM escolhe a próxima palavra")}
        />

        <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
          <fieldset className="space-y-2">
            <legend className="mb-2 text-sm leading-none font-medium">{t("Tipo")}</legend>
            <div className="grid grid-cols-2 gap-2" role="radiogroup">
              {(
                [
                  { value: "text", label: t("Texto"), icon: FileText },
                  { value: "video", label: t("Vídeo"), icon: PlayCircle },
                ] as const
              ).map(({ value, label, icon: Icon }) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={draft.type === value}
                  onClick={() => set("type", value)}
                  disabled={pending}
                  className={cn(
                    "flex h-11 items-center justify-center gap-2 rounded-xl border text-sm font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                    draft.type === value
                      ? "border-primary bg-primary/5 text-foreground ring-1 ring-primary"
                      : "bg-card text-muted-foreground hover:bg-muted",
                  )}
                >
                  <Icon className="size-4" aria-hidden="true" />
                  {label}
                </button>
              ))}
            </div>
          </fieldset>
          <div className="sm:w-36">
            <FormField
              label={t("Duração (min)")}
              type="number"
              inputMode="numeric"
              min={1}
              max={600}
              value={draft.durationMin}
              onChange={(e) => set("durationMin", e.target.value)}
              error={errors.durationMin}
              disabled={pending}
            />
          </div>
        </div>

        {draft.type === "video" && (
          <div className="space-y-3">
            <FormField
              label={t("Link do vídeo (YouTube)")}
              type="url"
              value={draft.videoUrl}
              onChange={(e) => set("videoUrl", e.target.value)}
              error={errors.videoUrl ?? (draft.videoUrl.trim() && !videoEmbed ? t("Use um link do YouTube (youtube.com ou youtube-nocookie.com).") : undefined)}
              hint={t("Aceita youtube.com/watch, youtu.be ou /embed. Exibido em modo de privacidade (youtube-nocookie).")}
              placeholder="https://www.youtube.com/watch?v=…"
              disabled={pending}
            />
            {videoId && (
              <div className="flex items-center gap-3 rounded-xl border bg-muted/40 p-2">
                {/* eslint-disable-next-line @next/next/no-img-element -- tiny remote thumbnail, allowed by CSP */}
                <img
                  src={`https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`}
                  alt={t("Miniatura do vídeo")}
                  className="aspect-video w-28 rounded-lg object-cover"
                />
                <div className="min-w-0 text-xs">
                  <p className="flex items-center gap-1 font-medium text-success">
                    <CheckCircle2 className="size-3.5" aria-hidden="true" /> {t("Link válido")}
                  </p>
                  <p className="truncate font-mono text-muted-foreground">{videoEmbed}</p>
                </div>
              </div>
            )}
          </div>
        )}

        {editing && modules.length > 1 && (
          <div className="space-y-2">
            <Label htmlFor="ls-module">{t("Módulo")}</Label>
            <Select value={draft.moduleId} onValueChange={(v) => v && set("moduleId", v)} disabled={pending}>
              <SelectTrigger id="ls-module" className="h-11 w-full rounded-xl bg-card px-3.5 shadow-soft dark:bg-input/30">
                <SelectValue>
                  {(v: string) => {
                    const i = modules.findIndex((m) => m.id === v);
                    return i >= 0 ? `${i + 1}. ${modules[i].title}` : "";
                  }}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {modules.map((m, i) => (
                  <SelectItem key={m.id} value={m.id}>
                    {i + 1}. {m.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        <MarkdownField
          label={draft.type === "video" ? t("Transcrição / resumo do vídeo (markdown)") : t("Conteúdo (markdown)")}
          value={draft.contentMd}
          onChange={(v) => set("contentMd", v)}
          error={errors.contentMd}
          disabled={pending}
          minRows={14}
          placeholder={`## ${t("Introdução")}\n\n${t("Escreva o conteúdo da aula. O tutor de IA responde com base neste texto.")}`}
        />

        {editing && <SummaryPanel lesson={editing} generating={generating.has(editing.id)} onRegenerate={onRegenerate} />}
      </div>

      <SheetFooter className="flex-row justify-end gap-2 border-t bg-muted/30 px-5 py-3">
        <Button type="button" variant="outline" onClick={onClose} disabled={pending}>
          {t("Cancelar")}
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Save aria-hidden="true" />}
          {editing ? t("Salvar aula") : t("Criar aula")}
        </Button>
      </SheetFooter>
    </form>
  );
}

function SummaryPanel({
  lesson,
  generating,
  onRegenerate,
}: {
  lesson: EditorLesson;
  generating: boolean;
  onRegenerate: (id: string) => Promise<void>;
}) {
  const t = useT();
  const locale = useLocale();
  const [busy, setBusy] = useState(false);
  const state = generating ? "generating" : lesson.summaryState;
  const meta = {
    generating: { label: t("Gerando…"), cls: "bg-focus-soft text-focus-strong", icon: Loader2 },
    fresh: {
      label: lesson.aiSummaryAt
        ? t("Gerado em {date}", { date: formatDateTime(lesson.aiSummaryAt, locale) })
        : t("Gerado"),
      cls: "bg-success/10 text-success",
      icon: CheckCircle2,
    },
    stale: { label: t("Desatualizado"), cls: "bg-mastery-soft text-mastery-strong", icon: AlertCircle },
    missing: { label: t("Ainda não gerado"), cls: "bg-muted text-muted-foreground", icon: AlertCircle },
  }[state];
  const Icon = meta.icon;

  return (
    <section aria-labelledby="ai-summary" className="space-y-3 rounded-2xl border bg-muted/30 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="ai-summary" className="flex items-center gap-2 text-sm font-semibold">
          <Sparkles className="size-4 text-focus" aria-hidden="true" /> {t("Resumo de IA")}
        </h3>
        <span className={cn("inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium", meta.cls)}>
          <Icon className={cn("size-3.5", state === "generating" && "animate-spin")} aria-hidden="true" />
          {meta.label}
        </span>
      </div>
      {lesson.aiSummary ? (
        <p className={cn("text-sm leading-relaxed whitespace-pre-line", state === "stale" && "text-muted-foreground")}>
          {lesson.aiSummary}
        </p>
      ) : (
        <p className="text-sm text-muted-foreground">
          {t(
            "O resumo descreve a aula e os tópicos cobertos; é usado no sumário do curso e pelo tutor para encontrar a aula certa.",
          )}
        </p>
      )}
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          {state === "stale"
            ? t("O conteúdo mudou desde a última geração.")
            : lesson.aiSummaryModel
              ? t("Modelo: {model}", { model: lesson.aiSummaryModel })
              : t("Somente leitura.")}
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={busy || generating}
          onClick={async () => {
            setBusy(true);
            try {
              await onRegenerate(lesson.id);
            } catch (err) {
              toast.error(t((err as Error).message));
            } finally {
              setBusy(false);
            }
          }}
        >
          <RefreshCw className={cn(busy && "animate-spin")} aria-hidden="true" />
          {lesson.aiSummary ? t("Regenerar") : t("Gerar agora")}
        </Button>
      </div>
    </section>
  );
}
