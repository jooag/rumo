"use client";

import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

import { useT } from "@/i18n/client";
import { cn } from "@/lib/utils";

/** Markdown rendered without raw HTML (react-markdown ignores HTML unless rehype-raw is added). */
const components: Components = {
  h1: (p) => <h1 className="mt-6 mb-3 text-xl font-semibold first:mt-0" {...p} />,
  h2: (p) => <h2 className="mt-6 mb-2 text-lg font-semibold first:mt-0" {...p} />,
  h3: (p) => <h3 className="mt-5 mb-2 text-base font-semibold first:mt-0" {...p} />,
  p: (p) => <p className="my-3 leading-relaxed first:mt-0 last:mb-0" {...p} />,
  ul: (p) => <ul className="my-3 list-disc space-y-1 pl-5" {...p} />,
  ol: (p) => <ol className="my-3 list-decimal space-y-1 pl-5" {...p} />,
  a: ({ href, ...p }) => (
    <a href={href} target="_blank" rel="noreferrer noopener" className="font-medium text-primary underline underline-offset-4" {...p} />
  ),
  blockquote: (p) => <blockquote className="my-4 border-l-2 pl-4 text-muted-foreground italic" {...p} />,
  code: ({ className, ...p }) => (
    <code className={cn("rounded bg-muted px-1 py-0.5 font-mono text-[0.85em]", className)} {...p} />
  ),
  pre: (p) => <pre className="my-4 overflow-x-auto rounded-xl bg-muted p-4 text-xs [&_code]:bg-transparent [&_code]:p-0" {...p} />,
  table: (p) => (
    <div className="my-4 overflow-x-auto">
      <table className="w-full border-collapse text-sm" {...p} />
    </div>
  ),
  th: (p) => <th className="border-b px-3 py-2 text-left font-medium" {...p} />,
  td: (p) => <td className="border-b px-3 py-2" {...p} />,
  hr: () => <hr className="my-6" />,
  img: () => null,
};

export function MarkdownPreview({ source, className }: { source: string; className?: string }) {
  const t = useT();
  if (!source.trim()) {
    return <p className={cn("text-sm text-muted-foreground italic", className)}>{t("Nada para pré-visualizar ainda.")}</p>;
  }
  return (
    <div className={cn("text-sm text-foreground", className)}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {source}
      </ReactMarkdown>
    </div>
  );
}
