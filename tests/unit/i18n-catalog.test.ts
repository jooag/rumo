import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { catalogParts, en } from "@/i18n/catalog";
import { negotiateLocale } from "@/i18n/config";
import { translate } from "@/i18n/translate";

/** Every literal t("…") call in src/, as the pt source string. */
function literalCalls(): { key: string; file: string }[] {
  const out: { key: string; file: string }[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const p = join(dir, name);
      if (statSync(p).isDirectory()) {
        if (name !== "seed-data" && name !== "i18n") walk(p);
      } else if (/\.(ts|tsx)$/.test(name)) {
        const src = readFileSync(p, "utf8");
        for (const m of src.matchAll(/\bt\(\s*("(?:[^"\\\n]|\\.)*")/g)) out.push({ key: JSON.parse(m[1]) as string, file: p });
      }
    }
  };
  walk(join(process.cwd(), "src"));
  return out;
}

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe("i18n catalog", () => {
  it("has an English entry for every literal t() call", () => {
    const missing = literalCalls().filter((c) => !(c.key in en));
    expect(missing.map((m) => `${m.file.replace(process.cwd(), "")}: ${m.key}`)).toEqual([]);
  });

  it("keeps {placeholders} identical in the English text", () => {
    const bad = Object.entries(en).filter(([pt, eng]) => placeholders(pt).join() !== placeholders(eng).join());
    expect(bad).toEqual([]);
  });

  it("defines each key in a single catalog file", () => {
    const seen = new Map<string, string>();
    const dupes: string[] = [];
    for (const [part, entries] of Object.entries(catalogParts)) {
      for (const key of Object.keys(entries)) {
        if (seen.has(key)) dupes.push(`${key} (${seen.get(key)} & ${part})`);
        seen.set(key, part);
      }
    }
    expect(dupes).toEqual([]);
  });

  it("translates with interpolation and falls back to Portuguese", () => {
    expect(translate("en", "Explorar como aluno")).toBe("Explore as student");
    expect(translate("pt", "Explorar como aluno")).toBe("Explorar como aluno");
    expect(translate("en", "Texto sem tradução {x}", { x: 1 })).toBe("Texto sem tradução 1");
  });

  it("negotiates the locale from Accept-Language", () => {
    expect(negotiateLocale("pt-BR,pt;q=0.9,en;q=0.8")).toBe("pt");
    expect(negotiateLocale("en-US,en;q=0.9,pt;q=0.5")).toBe("en");
    expect(negotiateLocale("de-DE")).toBe("en");
    expect(negotiateLocale("")).toBe("pt");
    expect(negotiateLocale("en;q=0.2,pt-BR;q=0.9")).toBe("pt");
  });
});
