"use client";

import { ArrowRight, Check, Loader2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { AuthCard } from "@/components/layout/auth-card";
import { FormField } from "@/components/layout/form-field";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/client";
import type { T } from "@/i18n/translate";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/utils";

type Errors = { name?: string; email?: string; password?: string; form?: string };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 8;

function validate(t: T, name: string, email: string, password: string): Errors {
  const errors: Errors = {};
  if (name.length < 2) errors.name = t("Informe seu nome (mínimo 2 caracteres).");
  if (!email) errors.email = t("Informe seu e-mail.");
  else if (!EMAIL_RE.test(email)) errors.email = t("Informe um e-mail válido.");
  if (password.length < MIN_PASSWORD) errors.password = t("A senha precisa ter pelo menos {n} caracteres.", { n: MIN_PASSWORD });
  else if (password.length > 128) errors.password = t("A senha pode ter no máximo 128 caracteres.");
  return errors;
}

/** Better Auth answers in English: translate the known codes, fall back to a generic message. */
function mapSignUpError(t: T, error: { code?: string; status?: number; message?: string }): Errors {
  const code = error.code ?? "";
  if (error.status === 429) return { form: t("Muitas tentativas. Aguarde um minuto e tente novamente.") };
  if (code.startsWith("USER_ALREADY_EXISTS")) {
    return { email: t("Já existe uma conta com este e-mail. Tente entrar ou use outro e-mail.") };
  }
  if (code === "PASSWORD_TOO_SHORT") {
    return { password: t("A senha precisa ter pelo menos {n} caracteres.", { n: MIN_PASSWORD }) };
  }
  if (code === "PASSWORD_TOO_LONG") return { password: t("A senha pode ter no máximo 128 caracteres.") };
  if (code.startsWith("INVALID_EMAIL")) return { email: t("Informe um e-mail válido.") };
  return { form: t("Não foi possível criar a conta agora. Verifique os dados e tente novamente.") };
}

export function SignupForm() {
  const t = useT();
  const [errors, setErrors] = useState<Errors>({});
  const [pending, setPending] = useState(false);
  const [password, setPassword] = useState("");

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") ?? "").trim();
    const email = String(form.get("email") ?? "").trim();
    const pwd = String(form.get("password") ?? "");

    const found = validate(t, name, email, pwd);
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setPending(true);
    const { error } = await authClient.signUp.email({ name, email, password: pwd });
    if (error) {
      setPending(false);
      setErrors(mapSignUpError(t, error));
      return;
    }
    // Self-signup is always a student account.
    // Full page load (see use-sign-out.ts): no client state survives an identity change.
    window.location.replace("/inicio");
  }

  const strongEnough = password.length >= MIN_PASSWORD;

  return (
    <AuthCard
      title={t("Crie sua conta")}
      description={t("Comece pela trilha Flow e avance no seu ritmo.")}
      footer={
        <>
          {t("Já tem conta?")}{" "}
          <Link href="/login" className="font-medium text-foreground underline-offset-4 hover:underline">
            {t("Entrar")}
          </Link>
        </>
      }
    >
      <form noValidate onSubmit={onSubmit} className="space-y-5">
        {errors.form && (
          <div
            role="alert"
            className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive"
          >
            {errors.form}
          </div>
        )}
        <FormField
          label={t("Nome")}
          name="name"
          autoComplete="name"
          placeholder={t("Como devemos te chamar?")}
          error={errors.name}
          disabled={pending}
          autoFocus
        />
        <FormField
          label={t("E-mail")}
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          placeholder={t("voce@exemplo.com")}
          error={errors.email}
          disabled={pending}
        />
        <FormField
          label={t("Senha")}
          name="password"
          type="password"
          autoComplete="new-password"
          placeholder={t("Mínimo de {n} caracteres", { n: MIN_PASSWORD })}
          error={errors.password}
          disabled={pending}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          hint={
            <span className={cn("inline-flex items-center gap-1.5 transition-colors", strongEnough && "text-success")}>
              <Check className={cn("size-3.5", !strongEnough && "opacity-40")} aria-hidden="true" />
              {t("Pelo menos {n} caracteres", { n: MIN_PASSWORD })}
            </span>
          }
        />
        <Button type="submit" size="lg" disabled={pending} className="group h-11 w-full rounded-xl text-sm">
          {pending ? (
            <>
              <Loader2 className="animate-spin" aria-hidden="true" />
              {t("Criando conta…")}
            </>
          ) : (
            <>
              {t("Criar conta")}
              <ArrowRight className="transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </>
          )}
        </Button>
        <p className="text-center text-xs text-muted-foreground">
          {t("Plataforma demonstrativa: use apenas dados fictícios.")}
        </p>
      </form>
    </AuthCard>
  );
}
