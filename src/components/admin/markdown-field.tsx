"use client";

import { Eye, PencilLine } from "lucide-react";
import { useId } from "react";

import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useT } from "@/i18n/client";
import { cn } from "@/lib/utils";

import { MarkdownPreview } from "./markdown-preview";

/** Markdown textarea with a "Pré-visualizar" tab. */
export function MarkdownField({
  label,
  value,
  onChange,
  placeholder,
  error,
  minRows = 10,
  disabled,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  error?: string;
  minRows?: number;
  disabled?: boolean;
}) {
  const t = useT();
  const id = useId();
  return (
    <div className="space-y-2">
      <Tabs defaultValue="write" className="gap-2">
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor={id}>{label}</Label>
          <TabsList className="h-8">
            <TabsTrigger value="write" className="px-2.5 text-xs">
              <PencilLine aria-hidden="true" /> {t("Escrever")}
            </TabsTrigger>
            <TabsTrigger value="preview" className="px-2.5 text-xs">
              <Eye aria-hidden="true" /> {t("Pré-visualizar")}
            </TabsTrigger>
          </TabsList>
        </div>
        <TabsContent value="write">
          <Textarea
            id={id}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            disabled={disabled}
            aria-invalid={error ? true : undefined}
            style={{ minHeight: `${minRows * 1.5}rem` }}
            className={cn("rounded-xl bg-card font-mono text-[13px] leading-relaxed shadow-soft md:text-[13px]")}
          />
          <p className="mt-1.5 text-xs text-muted-foreground">
            Markdown: <code className="font-mono">{t("## título")}</code>,{" "}
            <code className="font-mono">{t("**negrito**")}</code>, {t("listas, tabelas e blocos de código. HTML não é renderizado.")}
          </p>
        </TabsContent>
        <TabsContent value="preview">
          <div
            className="overflow-y-auto rounded-xl border bg-card p-4 shadow-soft"
            style={{ minHeight: `${minRows * 1.5}rem`, maxHeight: "60vh" }}
          >
            <MarkdownPreview source={value} />
          </div>
        </TabsContent>
      </Tabs>
      {error && <p className="text-xs font-medium text-destructive">{error}</p>}
    </div>
  );
}
