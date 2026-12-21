import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LessonMarkdown } from "@/components/lesson/markdown";

const render = (md: string) => renderToStaticMarkup(createElement(LessonMarkdown, null, md));

describe("LessonMarkdown raw HTML", () => {
  it("shows prompt tags literally instead of dropping them", () => {
    const html = render("Write your reasoning between <reasoning></reasoning> and the answer between <answer></answer>.");
    expect(html).toContain("&lt;reasoning&gt;&lt;/reasoning&gt;");
    expect(html).toContain("&lt;answer&gt;");
  });

  it("never renders HTML (block or inline)", () => {
    const html = render('<script>alert(1)</script>\n\nhi <img src=x onerror="alert(1)">');
    expect(html).not.toMatch(/<script|<img/);
    expect(html).toContain("&lt;script&gt;");
  });
});
