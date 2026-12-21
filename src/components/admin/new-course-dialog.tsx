"use client";

import { Loader2, Plus, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { FormField } from "@/components/layout/form-field";
import type { TrackSlug } from "@/components/layout/tracks";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { useT } from "@/i18n/client";
import { courseCreateSchema } from "@/lib/admin-schemas";

import { adminApi } from "./api";
import { type Level, LevelSelect, TrackSelect } from "./track-select";

export function NewCourseDialog({ defaultTrack = "flow" }: { defaultTrack?: TrackSlug }) {
  const t = useT();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [track, setTrack] = useState<TrackSlug>(defaultTrack);
  const [level, setLevel] = useState<Level>("beginner");
  const [summary, setSummary] = useState("");
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = courseCreateSchema.safeParse({ title, track, level, summary });
    if (!parsed.success) {
      const message = parsed.error.issues[0]?.message;
      setError(message && t(message));
      return;
    }
    setPending(true);
    try {
      const { course } = await adminApi<{ course: { id: string } }>("/courses", { method: "POST", body: parsed.data });
      toast.success(t("Curso criado como rascunho"), { description: t("Agora monte os módulos e as aulas.") });
      setOpen(false);
      router.push(`/admin/cursos/${course.id}`);
    } catch (err) {
      setError(t((err as Error).message));
      setPending(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o) {
          setTitle("");
          setSummary("");
          setError(undefined);
          setPending(false);
        }
      }}
    >
      <DialogTrigger render={<Button size="lg" className="h-10 rounded-xl px-4" />}>
        <Plus aria-hidden="true" /> {t("Novo curso")}
      </DialogTrigger>
      <DialogContent className="gap-5 rounded-2xl p-5 sm:max-w-lg">
        <DialogHeader>
          <div className="mb-1 flex size-10 items-center justify-center rounded-xl bg-gradient-brand text-white shadow-soft">
            <Sparkles className="size-5" aria-hidden="true" />
          </div>
          <DialogTitle className="text-lg">{t("Novo curso")}</DialogTitle>
          <DialogDescription>
            {t("O curso começa como rascunho: só aparece para os alunos depois de publicado.")}
          </DialogDescription>
        </DialogHeader>
        <form id="new-course" onSubmit={submit} className="space-y-4" noValidate>
          <FormField
            label={t("Título")}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t("Ex.: Prompt Engineering na prática")}
            error={error}
            autoFocus
            disabled={pending}
            maxLength={160}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="nc-track">{t("Trilha")}</Label>
              <TrackSelect id="nc-track" value={track} onChange={setTrack} disabled={pending} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="nc-level">{t("Nível")}</Label>
              <LevelSelect id="nc-level" value={level} onChange={setLevel} disabled={pending} />
            </div>
          </div>
          <FormField
            label={t("Resumo (opcional)")}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder={t("Uma frase sobre o que o aluno vai aprender")}
            maxLength={300}
            disabled={pending}
          />
        </form>
        <DialogFooter className="-mx-5 -mb-5 rounded-b-2xl px-5">
          <Button variant="outline" onClick={() => setOpen(false)} disabled={pending}>
            {t("Cancelar")}
          </Button>
          <Button type="submit" form="new-course" disabled={pending}>
            {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Plus aria-hidden="true" />}
            {t("Criar curso")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
