"use client";

import { Award, CheckCircle2, Circle, Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useOptimistic, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/client";
import { cn } from "@/lib/utils";

/**
 * "Marcar como concluída": flips to done optimistically, POSTs
 * /api/v1/lessons/:id/complete, then refreshes server data (syllabus, %).
 * On failure the optimistic state is rolled back automatically.
 */
export function CompleteButton({
  lessonId,
  completed,
  nextHref,
  className,
}: {
  lessonId: string;
  completed: boolean;
  nextHref?: string | null;
  className?: string;
}) {
  const t = useT();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [done, setDone] = useOptimistic(completed);

  function onClick() {
    if (done) return;
    startTransition(async () => {
      setDone(true);
      try {
        const res = await fetch(`/api/v1/lessons/${lessonId}/complete`, { method: "POST" });
        const body = await res.json().catch(() => null);
        if (!res.ok) {
          toast.error(body?.error?.message ? t(body.error.message as string) : t("Não foi possível salvar seu progresso."));
          return;
        }
        if (body?.courseCompleted) {
          toast.success(t("Parabéns, você concluiu o curso! 🎉"), {
            description: t("Seu certificado já está disponível."),
            duration: 8000,
            action: body.certificateCode
              ? { label: t("Ver certificado"), onClick: () => router.push(`/certificados/${body.certificateCode}`) }
              : undefined,
          });
        } else {
          toast.success(t("Aula concluída!"), {
            description: t("{percent}% do curso concluído.", { percent: body?.percent ?? 0 }),
            action: nextHref ? { label: t("Próxima aula"), onClick: () => router.push(nextHref) } : undefined,
          });
        }
        router.refresh();
      } catch {
        toast.error(t("Sem conexão. Tente novamente."));
      }
    });
  }

  if (done) {
    return (
      <div className={cn("flex flex-wrap items-center gap-3", className)}>
        <span
          role="status"
          className="inline-flex h-11 items-center gap-2 rounded-xl bg-track-soft px-4 text-sm font-semibold text-track-strong ring-1 ring-track/25 ring-inset"
        >
          {pending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <CheckCircle2 className="size-4" aria-hidden="true" />}
          {t("Aula concluída")}
        </span>
        {nextHref && !pending && (
          <Link href={nextHref} className="text-sm font-medium text-muted-foreground hover:text-foreground">
            {t("Ir para a próxima →")}
          </Link>
        )}
      </div>
    );
  }

  return (
    <Button
      size="lg"
      onClick={onClick}
      disabled={pending}
      className={cn("h-11 rounded-xl bg-track-gradient px-5 text-sm text-white shadow-glow hover:opacity-95", className)}
    >
      <Circle aria-hidden="true" />
      {t("Marcar como concluída")}
    </Button>
  );
}

export function CourseDoneBanner({ code }: { code: string | null }) {
  const t = useT();
  return (
    <div className="flex flex-col gap-3 rounded-2xl border bg-track-wash p-4 sm:flex-row sm:items-center">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-track-gradient text-white shadow-glow">
        <Award className="size-5" aria-hidden="true" />
      </span>
      <p className="flex-1 text-sm">
        <span className="font-semibold">{t("Curso concluído!")}</span>{" "}
        <span className="text-muted-foreground">{t("Você completou todas as aulas deste curso.")}</span>
      </p>
      {code && (
        <Link href={`/certificados/${code}`} className="text-sm font-medium text-track-strong hover:underline">
          {t("Ver certificado")}
        </Link>
      )}
    </div>
  );
}
