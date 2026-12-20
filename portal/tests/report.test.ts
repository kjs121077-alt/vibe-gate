import { describe, expect, it } from "vitest";
import { compareFindings } from "../lib/review/compare";
import { fixPrompt } from "../lib/review/fix-prompt";

const f = (rule_id: string, file_path: string | null, title = "t") => ({ rule_id, file_path, title });

describe("comparing two versions", () => {
  it("counts what was fixed, what stayed and what is new", () => {
    expect(compareFindings([f("sql", "a.ts"), f("secret", "b.ts"), f("secret", "b.ts")], [f("secret", "b.ts"), f("cors", "a.ts")])).toEqual({ resolved: 2, remaining: 1, added: 1 });
  });
  it("finds nothing to compare in two clean versions", () => {
    expect(compareFindings([], [])).toEqual({ resolved: 0, remaining: 0, added: 0 });
  });
});

describe("the text to paste into another AI tool", () => {
  it("names each place and never carries the code excerpt", () => {
    const finding = { title: "Exposed key", detail: "Anyone can use it.", suggestion: "Revoke it.", file_path: "lib/config.ts", line: 3, evidence: "const key = 'EXCERPT'" };
    const text = fixPrompt("Fix these.", "Tell me what changed.", [finding, { ...finding, file_path: null, line: null }]);
    expect(text).toContain("1. Exposed key (lib/config.ts:3)");
    expect(text).toContain("2. Exposed key\n");
    expect(text).not.toContain("EXCERPT");
  });
});
