import Markdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

import { cn } from "@/lib/utils";

type MdNode = { type: string; value?: string; children?: MdNode[] };
const PHRASING_PARENTS = new Set(["paragraph", "heading", "emphasis", "strong", "delete", "link", "tableCell", "linkReference"]);

/**
 * Raw HTML in lessons is shown as literal text instead of being dropped: lessons
 * teach prompt delimiters like <reasoning></reasoning>, which markdown parses as
 * HTML. The nodes become text, so React escapes them (never rendered as HTML).
 */
export function remarkHtmlAsText() {
  const walk = (node: MdNode) => {
    if (!node.children) return;
    const inline = PHRASING_PARENTS.has(node.type);
    node.children = node.children.map((child) => {
      if (child.type !== "html") {
        walk(child);
        return child;
      }
      const text: MdNode = { type: "text", value: child.value ?? "" };
      return inline ? text : { type: "paragraph", children: [text] };
    });
  };
  return (tree: MdNode) => walk(tree);
}

/**
 * Lesson/course markdown. Raw HTML never renders as HTML (shown as text by
 * remarkHtmlAsText; `skipHtml` stays as a second guard, no rehype-raw) and
 * react-markdown's default urlTransform strips javascript:/data: links.
 * Headings are shifted down one level: the page owns the <h1>.
 */
const components: Components = {
  h1: ({ ...p }) => <h2 className="mt-10 mb-3 text-xl font-semibold tracking-tight first:mt-0" {...p} />,
  h2: ({ ...p }) => (
    <h2 className="mt-10 mb-3 scroll-mt-24 text-lg font-semibold tracking-tight first:mt-0 md:text-xl" {...p} />
  ),
  h3: ({ ...p }) => <h3 className="mt-8 mb-2 text-base font-semibold tracking-tight md:text-lg" {...p} />,
  h4: ({ ...p }) => <h4 className="mt-6 mb-2 font-semibold" {...p} />,
  p: ({ ...p }) => <p className="my-4 leading-7 text-pretty text-foreground/90" {...p} />,
  a: ({ href, ...p }) => {
    const external = typeof href === "string" && /^https?:\/\//.test(href);
    return (
      <a
        href={href}
        className="font-medium text-track-strong underline decoration-track/40 underline-offset-4 hover:decoration-track"
        {...(external ? { target: "_blank", rel: "noopener noreferrer nofollow" } : {})}
        {...p}
      />
    );
  },
  ul: ({ ...p }) => <ul className="my-4 list-disc space-y-2 pl-6 marker:text-track" {...p} />,
  ol: ({ ...p }) => (
    <ol className="my-4 list-decimal space-y-2 pl-6 marker:font-mono marker:text-sm marker:text-muted-foreground" {...p} />
  ),
  li: ({ ...p }) => <li className="pl-1 leading-7 text-foreground/90" {...p} />,
  strong: ({ ...p }) => <strong className="font-semibold text-foreground" {...p} />,
  blockquote: ({ ...p }) => (
    <blockquote
      className="my-6 rounded-r-xl border-l-4 border-track bg-track-soft/60 px-5 py-1 text-foreground/90 [&>p]:my-3"
      {...p}
    />
  ),
  hr: () => <hr className="my-10 border-border" />,
  code: ({ className, ...p }) => {
    const block = /language-/.test(className ?? "");
    return (
      <code
        className={cn(
          block
            ? "font-mono text-[13px] leading-6"
            : "rounded-md bg-muted px-1.5 py-0.5 font-mono text-[0.85em] text-foreground",
          className,
        )}
        {...p}
      />
    );
  },
  pre: ({ ...p }) => (
    <pre
      className="my-6 overflow-x-auto rounded-xl border bg-muted/60 p-4 font-mono text-[13px] leading-6 dark:bg-black/30 [&>code]:bg-transparent [&>code]:p-0"
      {...p}
    />
  ),
  table: ({ ...p }) => (
    <div className="my-6 overflow-x-auto rounded-xl border">
      <table className="w-full border-collapse text-sm" {...p} />
    </div>
  ),
  thead: ({ ...p }) => <thead className="bg-muted/60" {...p} />,
  th: ({ ...p }) => <th className="border-b px-4 py-2.5 text-left font-semibold" {...p} />,
  td: ({ ...p }) => <td className="border-b px-4 py-2.5 align-top last:border-b-0" {...p} />,
  img: ({ alt, ...p }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img alt={alt ?? ""} loading="lazy" className="my-6 rounded-xl border" {...p} />
  ),
};

/** Removes a leading `# Title` line (the page already shows the title). */
export function stripLeadingH1(md: string): string {
  return md
    .replace(/^\s*#\s+[^\n]+\n+/, "")
    // Video transcripts open with an "*Transcrição e notas do vídeo.*" line (English:
    // "*Video transcript and notes.*"); the page has its own heading.
    .replace(/^\s*\*(?:Transcrição|Video transcript)[^\n]*\*\s*\n+/i, "");
}

export function LessonMarkdown({ children, className }: { children: string; className?: string }) {
  return (
    <div className={cn("text-[15px] md:text-base", className)}>
      <Markdown remarkPlugins={[remarkGfm, remarkHtmlAsText]} skipHtml components={components}>
        {children}
      </Markdown>
    </div>
  );
}
