"use client";

import { Loader2, MessageCircleQuestion, Plus, Save, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { FormField } from "@/components/layout/form-field";
import { getTrack, type TrackSlug } from "@/components/layout/tracks";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useT } from "@/i18n/client";
import { courseUpdateSchema, MAX_STARTER_QUESTIONS } from "@/lib/admin-schemas";
import { cn } from "@/lib/utils";

import { adminApi } from "./api";
import { MarkdownField } from "./markdown-field";
import { type Level, LevelSelect, TrackSelect } from "./track-select";
import type { EditorCourse } from "./types";

type Draft = {
  title: string;
  track: TrackSlug;
  level: Level;
  summary: string;
  descriptionMd: string;
  starterQuestions: string[];
};

const toDraft = (c: EditorCourse): Draft => ({
  title: c.title,
  track: getTrack(c.track).slug,
  level: c.level,
  summary: c.summary,
  descriptionMd: c.descriptionMd,
  starterQuestions: [...c.starterQuestions],
});

export function CourseDetailsForm({ course, onSaved }: { course: EditorCourse; onSaved: () => Promise<void> }) {
  const t = useT();
  const [draft, setDraft] = useState<Draft>(() => toDraft(course));
  const [base, setBase] = useState<Draft>(() => toDraft(course));
  const [newQuestion, setNewQuestion] = useState("");
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);

  const dirty = JSON.stringify(draft) !== JSON.stringify(base);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const canAddQuestion = draft.starterQuestions.length < MAX_STARTER_QUESTIONS;

  function addQuestion() {
    const q = newQuestion.trim();
    if (q.length < 5 || !canAddQuestion) return;
    set("starterQuestions", [...draft.starterQuestions, q]);
    setNewQuestion("");
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const payload = { ...draft, starterQuestions: draft.starterQuestions.map((q) => q.trim()).filter(Boolean) };
    const parsed = courseUpdateSchema.safeParse(payload);
    if (!parsed.success) {
      const message = parsed.error.issues[0]?.message;
      setError(message && t(message));
      return;
    }
    setError(undefined);
    setPending(true);
    try {
      await adminApi(`/courses/${course.id}`, { method: "PATCH", body: parsed.data });
      setBase(payload);
      setDraft(payload);
      toast.success(t("Detalhes salvos"));
      await onSaved();
    } catch (err) {
      setError(t((err as Error).message));
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={save} noValidate className="space-y-6">
      {error && (
        <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive">
          {error}
        </div>
      )}

      <section className="space-y-5 rounded-2xl border bg-card p-4 shadow-soft md:p-6" aria-labelledby="sec-basics">
        <h2 id="sec-basics" className="text-base">{t("Informações básicas")}</h2>
        <FormField
          label={t("Título")}
          value={draft.title}
          onChange={(e) => set("title", e.target.value)}
          maxLength={160}
          disabled={pending}
          hint={
            <>
              {t("Endereço público:")} <code className="font-mono">/cursos/{course.slug}</code> {t("(não muda ao renomear).")}
            </>
          }
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="cd-track">{t("Trilha")}</Label>
            <TrackSelect id="cd-track" value={draft.track} onChange={(v) => set("track", v)} disabled={pending} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="cd-level">{t("Nível")}</Label>
            <LevelSelect id="cd-level" value={draft.level} onChange={(v) => set("level", v)} disabled={pending} />
          </div>
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="cd-summary">{t("Resumo")}</Label>
            <span className={cn("text-xs tabular-nums", draft.summary.length > 300 ? "text-destructive" : "text-muted-foreground")}>
              {draft.summary.length}/300
            </span>
          </div>
          <Textarea
            id="cd-summary"
            value={draft.summary}
            onChange={(e) => set("summary", e.target.value)}
            disabled={pending}
            rows={2}
            placeholder={t("Uma ou duas frases que aparecem no card do curso.")}
            className="rounded-xl bg-card shadow-soft"
          />
        </div>
      </section>

      <section className="rounded-2xl border bg-card p-4 shadow-soft md:p-6" aria-label={t("Descrição")}>
        <MarkdownField
          label={t("Descrição (markdown)")}
          value={draft.descriptionMd}
          onChange={(v) => set("descriptionMd", v)}
          placeholder={t("## O que você vai aprender…")}
          disabled={pending}
          minRows={8}
        />
      </section>

      <section className="space-y-4 rounded-2xl border bg-card p-4 shadow-soft md:p-6" aria-labelledby="sec-questions">
        <div className="flex items-start gap-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-focus-soft text-focus-strong">
            <MessageCircleQuestion className="size-4.5" aria-hidden="true" />
          </div>
          <div>
            <h2 id="sec-questions" className="text-base">{t("Perguntas sugeridas ao tutor")}</h2>
            <p className="text-sm text-muted-foreground">
              {t("Até {n} perguntas que o tutor consegue responder com as aulas deste curso.", { n: MAX_STARTER_QUESTIONS })}
            </p>
          </div>
        </div>
        {draft.starterQuestions.length > 0 ? (
          <ol className="space-y-2">
            {draft.starterQuestions.map((q, i) => (
              <li key={i} className="flex items-center gap-2">
                <span className="w-5 shrink-0 text-right font-mono text-xs text-muted-foreground tabular-nums">{i + 1}.</span>
                <Input
                  value={q}
                  aria-label={t("Pergunta {n}", { n: i + 1 })}
                  onChange={(e) =>
                    set(
                      "starterQuestions",
                      draft.starterQuestions.map((x, j) => (j === i ? e.target.value : x)),
                    )
                  }
                  disabled={pending}
                  maxLength={200}
                  className="h-10 rounded-xl"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={t("Remover pergunta {n}", { n: i + 1 })}
                  onClick={() => set("starterQuestions", draft.starterQuestions.filter((_, j) => j !== i))}
                  disabled={pending}
                >
                  <X aria-hidden="true" />
                </Button>
              </li>
            ))}
          </ol>
        ) : (
          <p className="rounded-xl border border-dashed px-4 py-3 text-sm text-muted-foreground">
            {t("Nenhuma pergunta sugerida. Os alunos verão o campo do tutor vazio.")}
          </p>
        )}
        {canAddQuestion && (
          <div className="flex gap-2">
            <Input
              value={newQuestion}
              onChange={(e) => setNewQuestion(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addQuestion();
                }
              }}
              placeholder={t("Ex.: Qual a diferença entre zero-shot e few-shot?")}
              aria-label={t("Nova pergunta sugerida")}
              disabled={pending}
              maxLength={200}
              className="h-10 rounded-xl"
            />
            <Button
              type="button"
              variant="outline"
              className="h-10 rounded-xl"
              onClick={addQuestion}
              disabled={pending || newQuestion.trim().length < 5}
            >
              <Plus aria-hidden="true" /> {t("Adicionar")}
            </Button>
          </div>
        )}
      </section>

      <div className="sticky bottom-20 z-10 flex items-center justify-end gap-3 rounded-2xl border bg-background/85 p-3 shadow-lifted backdrop-blur-xl md:bottom-4">
        <p className="mr-auto pl-1 text-xs text-muted-foreground" aria-live="polite">
          {dirty ? t("Alterações não salvas") : t("Tudo salvo")}
        </p>
        <Button type="button" variant="ghost" disabled={!dirty || pending} onClick={() => setDraft(base)}>
          {t("Descartar")}
        </Button>
        <Button type="submit" disabled={!dirty || pending}>
          {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Save aria-hidden="true" />}
          {t("Salvar detalhes")}
        </Button>
      </div>
    </form>
  );
}
