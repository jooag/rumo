"use client";

import { ArrowRight, Loader2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { AuthCard, DemoAccessHint } from "@/components/layout/auth-card";
import { FormField } from "@/components/layout/form-field";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";

type Errors = { email?: string; password?: string; form?: string };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validate(email: string, password: string): Errors {
  const errors: Errors = {};
  if (!email) errors.email = "Informe seu e-mail.";
  else if (!EMAIL_RE.test(email)) errors.email = "Informe um e-mail válido.";
  if (!password) errors.password = "Informe sua senha.";
  return errors;
}

export function LoginForm() {
  const [errors, setErrors] = useState<Errors>({});
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");

    const found = validate(email, password);
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setPending(true);
    const { data, error } = await authClient.signIn.email({ email, password });
    if (error || !data) {
      setPending(false);
      setErrors({
        form:
          error?.status === 429
            ? "Muitas tentativas. Aguarde um minuto e tente novamente."
            : "E-mail ou senha inválidos.",
      });
      return;
    }
    const role = (data.user as { role?: string }).role;
    const home = role === "admin" ? "/admin" : "/inicio";
    // Full page load: a new identity must not reuse client state kept from the
    // previous session (see use-sign-out.ts).
    window.location.replace(safeReturnPath(role) ?? home);
  }

  return (
    <AuthCard
      title="Bem-vindo de volta"
      description="Entre para continuar suas trilhas de onde parou."
      footer={
        <>
          Ainda não tem conta?{" "}
          <Link href="/cadastro" className="font-medium text-foreground underline-offset-4 hover:underline">
            Criar conta
          </Link>
        </>
      }
    >
      <form noValidate onSubmit={onSubmit} className="space-y-5" aria-describedby={errors.form ? "login-error" : undefined}>
        {errors.form && (
          <div
            id="login-error"
            role="alert"
            className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive"
          >
            {errors.form}
          </div>
        )}
        <FormField
          label="E-mail"
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          placeholder="voce@exemplo.com"
          error={errors.email}
          disabled={pending}
          autoFocus
        />
        <FormField
          label="Senha"
          name="password"
          type="password"
          autoComplete="current-password"
          placeholder="Sua senha"
          error={errors.password}
          disabled={pending}
        />
        <Button type="submit" size="lg" disabled={pending} className="group h-11 w-full rounded-xl text-sm">
          {pending ? (
            <>
              <Loader2 className="animate-spin" aria-hidden="true" />
              Entrando…
            </>
          ) : (
            <>
              Entrar
              <ArrowRight className="transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </>
          )}
        </Button>
      </form>
      <DemoAccessHint />
    </AuthCard>
  );
}

/**
 * `?next=` set by src/proxy.ts. Only same-site absolute paths are accepted
 * (no "//host" or "/\\host" open redirects); students are never sent to /admin.
 */
function safeReturnPath(role: string | undefined): string | null {
  const next = new URLSearchParams(window.location.search).get("next");
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return null;
  if (role !== "admin" && next.startsWith("/admin")) return null;
  return next;
}
