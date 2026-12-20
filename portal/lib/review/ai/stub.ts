import { englishSummary } from "../../i18n/text";
import { findingText } from "../finding";
import { CODE_FILE, TEST_FILE, lineAt, lineText, stripComments } from "../text";
import type { AiReviewer } from "./types";

/**
 * STUB. No model is called: two fixed rules stand in for the AI review, so the rest of the
 * workflow can be built, tested and shown offline at no cost. Results are labeled "stub"
 * wherever they appear. The real reviewer is in bedrock.ts.
 */
export const stubReviewer: AiReviewer = {
  mode: "stub",
  model: null,
  async review({ files, dataLevel, staticFindings }) {
    const findings: Awaited<ReturnType<AiReviewer["review"]>>["findings"] = [];
    for (const file of files) {
      if (!CODE_FILE.test(file.path) || TEST_FILE.test(file.path)) continue;
      const code = stripComments(file.content);
      if (dataLevel !== "public") {
        for (const m of code.matchAll(/\bfetch\(\s*["'`]https?:\/\/([^/"'`$]+)/g)) {
          if (/^(localhost|127\.0\.0\.1)(:|$)/.test(m[1])) continue;
          const line = lineAt(code, m.index);
          findings.push({
            ruleId: "ai/external-transfer",
            severity: dataLevel === "internal" ? "medium" : "high",
            filePath: file.path,
            line,
            evidence: lineText(file.content, line),
            ...findingText("externalTransfer", { level: dataLevel, host: m[1] }),
          });
        }
      }
      for (const m of code.matchAll(/\bconsole\.\w+\([^)\n]*\b(?:salary|ssn|password|employee|customer|email)\w*/gi)) {
        const line = lineAt(code, m.index);
        findings.push({
          ruleId: "ai/personal-data-in-logs",
          severity: "medium",
          filePath: file.path,
          line,
          evidence: lineText(file.content, line),
          ...findingText("personalDataInLogs"),
        });
      }
    }
    const blockers = staticFindings.filter((f) => f.severity === "critical").length;
    const key = blockers > 0 ? "stubCritical" : staticFindings.length + findings.length > 0 ? "stubSome" : "stubNone";
    const values = { count: blockers };
    return { summary: englishSummary(key, values), summaryLocalized: { key, values }, findings };
  },
};
