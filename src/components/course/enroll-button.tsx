"use client";

import { Loader2, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/client";
import { cn } from "@/lib/utils";

/** POST /api/v1/courses/:id/enroll, then jump into the first lesson. */
export function EnrollButton({ courseId, courseSlug, className }: { courseId: string; courseSlug: string; className?: string }) {
  const t = useT();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function onClick() {
    startTransition(async () => {
      try {
        const res = await fetch(`/api/v1/courses/${courseId}/enroll`, { method: "POST" });
        const body = await res.json().catch(() => null);
        if (!res.ok) {
          toast.error(body?.error?.message ? t(body.error.message as string) : t("Não foi possível concluir a matrícula."));
          return;
        }
        toast.success(t("Matrícula feita! Bons estudos."));
        const first = body?.enrollment?.firstLessonId as string | null;
        if (first) router.push(`/cursos/${courseSlug}/aulas/${first}`);
        else router.refresh();
      } catch {
        toast.error(t("Sem conexão. Tente novamente."));
      }
    });
  }

  return (
    <Button
      size="lg"
      onClick={onClick}
      disabled={pending}
      className={cn("h-11 rounded-xl px-5 text-sm shadow-soft", className)}
    >
      {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Sparkles aria-hidden="true" />}
      {pending ? t("Matriculando…") : t("Matricular-se gratuitamente")}
    </Button>
  );
}
