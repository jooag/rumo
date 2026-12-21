"use client";

import { AlertCircle, Clock, GraduationCap, Loader2, ShieldCheck, Sparkles } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/client";
import { cn } from "@/lib/utils";

type Role = "student" | "admin";
type Notice = { kind: "limit"; retryMin: number } | { kind: "error"; message: string };

/**
 * One-click demo: creates a private guest account (POST /api/v1/demo/guest)
 * and opens the app signed in. No shared credentials; guests are deleted after 24h.
 */
export function DemoAccess() {
  const t = useT();
  const [pending, setPending] = useState<Role | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);

  async function explore(role: Role) {
    setPending(role);
    setNotice(null);
    try {
      const res = await fetch("/api/v1/demo/guest", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ role }),
      });
      if (res.status === 429) {
        const seconds = Number(res.headers.get("Retry-After")) || 3600;
        setPending(null);
        setNotice({ kind: "limit", retryMin: Math.max(1, Math.ceil(seconds / 60)) });
        return;
      }
      const data = (await res.json().catch(() => null)) as { redirect?: string; error?: { message?: string } } | null;
      if (!res.ok || !data?.redirect) throw new Error(data?.error?.message ?? "Não foi possível iniciar a demonstração. Tente novamente.");
      // Full page load: the new identity starts with fresh client state (see use-sign-out.ts).
      window.location.replace(data.redirect);
    } catch (e) {
      setPending(null);
      setNotice({ kind: "error", message: (e as Error).message });
    }
  }

  return (
    <section aria-labelledby="demo-access-title" className="mt-6 rounded-2xl border bg-muted/40 p-4">
      <div className="flex items-start gap-3">
        <Sparkles className="mt-0.5 size-4 shrink-0 text-focus-strong" aria-hidden="true" />
        <div className="min-w-0 space-y-1">
          <h2 id="demo-access-title" className="text-sm font-semibold">
            {t("Explore sem criar conta")}
          </h2>
          <p className="text-sm text-muted-foreground">
            {t("Uma conta de demonstração só sua, com dados de exemplo. Ela é apagada em 24 horas.")}
          </p>
        </div>
      </div>
      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        <Button
          type="button"
          variant="outline"
          className="h-10 rounded-xl"
          disabled={pending !== null}
          onClick={() => explore("student")}
        >
          {pending === "student" ? <Loader2 className="animate-spin" aria-hidden="true" /> : <GraduationCap aria-hidden="true" />}
          {t("Explorar como aluno")}
        </Button>
        <Button
          type="button"
          variant="outline"
          className="h-10 rounded-xl"
          disabled={pending !== null}
          onClick={() => explore("admin")}
        >
          {pending === "admin" ? <Loader2 className="animate-spin" aria-hidden="true" /> : <ShieldCheck aria-hidden="true" />}
          {t("Explorar como admin")}
        </Button>
      </div>
      {notice && (
        <div
          role="alert"
          className={cn(
            "mt-3 flex items-start gap-2.5 rounded-xl border px-3 py-2.5 text-sm",
            notice.kind === "limit"
              ? "border-amber-500/30 bg-amber-500/10 text-amber-900 dark:text-amber-200"
              : "border-destructive/30 bg-destructive/10 text-destructive",
          )}
        >
          {notice.kind === "limit" ? (
            <Clock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          ) : (
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          )}
          <div className="min-w-0">
            {notice.kind === "limit" ? (
              <>
                <p className="font-medium">{t("Muitas demonstrações foram abertas a partir desta rede.")}</p>
                <p className="mt-0.5 text-xs opacity-80">
                  {notice.retryMin >= 60
                    ? t("Tente de novo em cerca de 1 hora, ou entre com uma conta acima.")
                    : t("Tente de novo em cerca de {min} min, ou entre com uma conta acima.", { min: notice.retryMin })}
                </p>
              </>
            ) : (
              <p className="font-medium">{t(notice.message)}</p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
