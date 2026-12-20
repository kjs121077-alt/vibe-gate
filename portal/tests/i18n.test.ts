import { readdirSync, readFileSync } from "node:fs";
import { createTranslator } from "use-intl/core";
import { describe, expect, it } from "vitest";
import { chooseLocale } from "../lib/i18n/locale";
import { englishError, englishFinding, UserError } from "../lib/i18n/text";
import { runReview } from "../lib/review/engine";
import en from "../messages/en.json";
import ko from "../messages/ko.json";

type Tree = { [key: string]: string | string[] | Tree | Tree[] };
const flatten = (tree: Tree, path = ""): [string, string][] =>
  Object.entries(tree).flatMap(([key, value]) => (typeof value === "string" ? [[path + key, value] as [string, string]] : flatten(value as Tree, `${path}${key}.`)));

/** Names of the values a message takes, without the text inside plural and select branches. */
const values = (message: string) => [...new Set([...message.matchAll(/\{(\w+)(?=\}|,)/g)].map((m) => m[1]).filter((name) => /^[a-z]\w*$/.test(name)))].sort();

/** Names that are the same in every language. */
const PRODUCTS = ["AWS Amplify", "AWS Lambda", "Amazon Bedrock", "Claude Sonnet 5.5", "Next.js", "PostgreSQL"];

const english = new Map(flatten(en));
const korean = new Map(flatten(ko));

describe("the two languages", () => {
  it("have the same keys, and no empty text", () => {
    expect([...korean.keys()].sort()).toEqual([...english.keys()].sort());
    expect([...korean, ...english].filter(([, text]) => !text.trim())).toEqual([]);
  });

  it("take the same values and can be formatted", () => {
    for (const [key, message] of english) {
      const translated = korean.get(key)!;
      // "{public {public} …}" repeats a branch's text, which is a word here and not a value.
      const names = values(message).filter((name) => !/^(public|internal|confidential|restricted)$/.test(name));
      expect([key, values(translated)]).toEqual([key, names]);
      const sample = Object.fromEntries(names.map((name) => [name, /^(count|findings|files|skipped|more|points|open)$/.test(name) ? 2 : "x"]));
      for (const [locale, messages] of [["en", en], ["ko", ko]] as const) {
        const t = createTranslator({ locale, messages, onError: (error) => { throw error; } }) as unknown as (k: string, v: object) => string;
        expect(t(key, sample)).not.toBe(key);
        // An apostrophe right before a brace makes ICU print the name instead of the value.
        if (!key.startsWith("findings.")) for (const name of names) expect([key, t(key, sample)]).not.toEqual([key, expect.stringContaining(`{${name}}`)]);
      }
    }
  });

  it("leave nothing in English: every Korean text has Hangul, unless it only joins values", () => {
    expect([...korean].filter(([, text]) => !PRODUCTS.includes(text) && !/[가-힣]/.test(text) && /\p{L}/u.test(text.replace(/\{\w+\}/g, ""))).map(([key]) => key)).toEqual([]);
  });

  it("are the only place where screens hold text", () => {
    const files = ["app", "components"].flatMap((dir) => readdirSync(new URL(`../${dir}`, import.meta.url), { recursive: true }).map((f) => `${dir}/${f}`));
    for (const file of files.filter((f) => f.endsWith(".tsx"))) {
      const source = readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
      const words = [...source.matchAll(/>\s*([A-Z][a-z]+(?: [a-z]+)+[.?]?)\s*</g)].map((m) => m[1]);
      expect([file, words]).toEqual([file, []]);
    }
  });
});

describe("choosing the language", () => {
  it.each([
    ["ko", "ko"],
    ["en", "en"],
    [undefined, "en"],
    ["../../etc/passwd", "en"],
  ])("with cookie %s is %s", (cookie, expected) => {
    expect(chooseLocale(cookie)).toBe(expected);
  });
});

describe("stored text", () => {
  it("keeps English beside the key, so either can be shown later", async () => {
    const tree = { files: [{ path: "app/api/staff/route.ts", content: "export async function GET() { return Response.json(await db.query('select 1')) }" }], skipped: [] };
    const report = await runReview(tree, { name: "x", description: "", dataLevel: "internal" });
    expect(report.findings.length).toBeGreaterThan(0);
    for (const f of report.findings) {
      expect(f.localized && "key" in f.localized && englishFinding(f.localized.key, f.localized.values)).toEqual({ title: f.title, detail: f.detail, suggestion: f.suggestion });
    }
    expect(report.ai.summaryLocalized).toMatchObject({ key: expect.any(String) });
  });

  it("does not read braces or tags in a value as part of the message", () => {
    expect(englishError({ key: "archiveUnread", values: { path: "app/{id}/<b>.ts" } })).toContain("app/{id}/<b>.ts");
    expect(new UserError("lockForeign", { name: "{x}" }).message).toContain("{x}");
  });
});
