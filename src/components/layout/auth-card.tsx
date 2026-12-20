"use client";

import { Info } from "lucide-react";
import { motion } from "motion/react";

/** Animated wrapper for the auth forms: title, description, body, footer. */
export function AuthCard({
  title,
  description,
  children,
  footer,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="mb-8 space-y-2">
        <h1 className="text-2xl md:text-3xl">{title}</h1>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      {children}
      {footer && <div className="mt-8 text-center text-sm text-muted-foreground">{footer}</div>}
    </motion.div>
  );
}

/** Hint for reviewers — intentionally without credentials (they live only in env/README). */
export function DemoAccessHint() {
  return (
    <aside
      aria-label="Acesso de demonstração"
      className="mt-6 flex gap-3 rounded-2xl border border-dashed bg-muted/40 p-4 text-sm"
    >
      <Info className="mt-0.5 size-4 shrink-0 text-focus-strong" aria-hidden="true" />
      <div className="space-y-1">
        <p className="font-medium">Acesso de demonstração</p>
        <p className="text-muted-foreground">
          Use as contas de aluno ou administrador criadas pelo seed. As credenciais não ficam no
          repositório — veja o README ou as instruções enviadas com o case.
        </p>
      </div>
    </aside>
  );
}
