"use client";

import { AlertTriangle, Loader2 } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useT } from "@/i18n/client";

/**
 * Destructive confirmation. With `confirmText`, the user must type it to enable the action
 * (used for deleting a whole course).
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  confirmText,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: React.ReactNode;
  confirmLabel?: string;
  confirmText?: string;
  onConfirm: () => Promise<void>;
}) {
  const t = useT();
  const [typed, setTyped] = useState("");
  const [pending, setPending] = useState(false);
  const blocked = confirmText !== undefined && typed.trim() !== confirmText;
  // "Digite {text} para confirmar" with the slug rendered as <code> in place of {text}.
  const [typeBefore, typeAfter = ""] = t("Digite {text} para confirmar").split("{text}");

  async function run() {
    setPending(true);
    try {
      await onConfirm();
      onOpenChange(false);
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (pending) return;
        if (o) setTyped("");
        onOpenChange(o);
      }}
    >
      <DialogContent className="gap-5 rounded-2xl p-5 sm:max-w-md">
        <DialogHeader>
          <div className="mb-1 flex size-10 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
            <AlertTriangle className="size-5" aria-hidden="true" />
          </div>
          <DialogTitle className="text-lg">{title}</DialogTitle>
          <DialogDescription render={<div />}>{description}</DialogDescription>
        </DialogHeader>
        {confirmText !== undefined && (
          <div className="space-y-2">
            <Label htmlFor="confirm-text">
              {typeBefore}
              <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">{confirmText}</code>
              {typeAfter}
            </Label>
            <Input
              id="confirm-text"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              autoComplete="off"
              spellCheck={false}
              className="h-10 rounded-xl font-mono"
            />
          </div>
        )}
        <DialogFooter className="-mx-5 -mb-5 rounded-b-2xl px-5">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>
            {t("Cancelar")}
          </Button>
          <Button
            className="bg-destructive text-white hover:bg-destructive/90"
            onClick={run}
            disabled={pending || blocked}
          >
            {pending && <Loader2 className="animate-spin" aria-hidden="true" />}
            {confirmLabel ?? t("Excluir")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
