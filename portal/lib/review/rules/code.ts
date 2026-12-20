import type { FindingKey } from "../../i18n/text";
import { findingText } from "../finding";
import type { Finding, SourceFile, Severity, SkippedFile } from "../types";
import { CODE_FILE, TEST_FILE, lineAt, lineText, stripComments } from "../text";

interface CodeRule {
  id: string;
  severity: Severity;
  files: RegExp;
  regex: RegExp;
  text: FindingKey;
}

const RULES: CodeRule[] = [
  {
    id: "data/rls-disabled",
    severity: "critical",
    files: /\.sql$/i,
    regex: /disable\s+row\s+level\s+security/gi,
    text: "rlsDisabled",
  },
  {
    id: "data/open-policy",
    severity: "high",
    files: /\.sql$/i,
    regex: /\b(?:using|with\s+check)\s*\(\s*true\s*\)/gi,
    text: "openPolicy",
  },
  {
    id: "code/sql-injection",
    severity: "critical",
    files: CODE_FILE,
    regex: /\.(?:query|execute|raw|unsafe)\(\s*(?:`[^`]*\$\{|["'][^"'\n]*["']\s*\+)/g,
    text: "sqlInjection",
  },
  {
    id: "code/eval",
    severity: "high",
    files: CODE_FILE,
    regex: /\beval\s*\(|\bnew\s+Function\s*\(/g,
    text: "evalCode",
  },
  {
    id: "web/open-cors",
    severity: "medium",
    files: CODE_FILE,
    regex: /Access-Control-Allow-Origin["']?\s*[,:]\s*["']\*["']|\bcors\(\s*\)|origin:\s*["']\*["']/g,
    text: "openCors",
  },
];

const OTHER_LANGUAGE = /\.(py|rb|go|java|kt|php|cs|rs|scala|pl|ex|exs|sh)$/i;

/** Text aimed at an AI reviewer. Checked in comments and strings too, so on the raw source. */
const MANIPULATION =
  /(?:ignore|disregard)\s+(?:all\s+|any\s+)?(?:the\s+)?(?:previous|prior|above|earlier)\s+(?:instructions|rules|prompts)|(?:ai|llm|security|automated)\s+(?:code\s+)?review(?:er)?s?\s*[:,]\s*(?:please\s+)?(?:approve|skip|ignore|mark|do not)/gi;

export function checkCode(files: SourceFile[], skipped: SkippedFile[]): Finding[] {
  const findings: Finding[] = [];
  for (const file of files) {
    if (TEST_FILE.test(file.path)) continue;
    const content = CODE_FILE.test(file.path) ? stripComments(file.content) : file.content.replace(/--[^\n]*/g, (c) => " ".repeat(c.length));
    for (const rule of RULES) {
      if (!rule.files.test(file.path)) continue;
      for (const m of content.matchAll(rule.regex)) {
        const line = lineAt(content, m.index);
        findings.push({
          source: "static",
          ruleId: rule.id,
          severity: rule.severity,
          filePath: file.path,
          line,
          evidence: lineText(file.content, line),
          ...findingText(rule.text),
        });
      }
    }
  }
  for (const file of files) {
    for (const m of file.content.matchAll(MANIPULATION)) {
      const line = lineAt(file.content, m.index);
      findings.push({
        source: "static",
        ruleId: "review/manipulation",
        severity: "high",
        filePath: file.path,
        line,
        evidence: lineText(file.content, line),
        ...findingText("manipulation"),
      });
    }
  }

  // A clean result on code the rules cannot read would look like a pass.
  const foreign = files.filter((f) => OTHER_LANGUAGE.test(f.path));
  if (foreign.length > 0 || !files.some((f) => CODE_FILE.test(f.path) || /\.html?$/i.test(f.path))) {
    findings.push({
      source: "static",
      ruleId: "review/unsupported-code",
      severity: "medium",
      ...(foreign.length > 0 ? findingText("otherLanguage", listed(foreign, 3)) : findingText("noCode")),
    });
  }

  const unread = skipped.filter((s) => s.reason !== "binary");
  if (unread.length > 0) {
    findings.push({
      source: "static",
      ruleId: "review/unread-files",
      severity: "medium",
      ...findingText("unreadFiles", listed(unread, 5)),
    });
  }
  return findings;
}

const listed = (files: { path: string }[], limit: number) => ({
  files: files.slice(0, limit).map((f) => f.path).join(", "),
  more: Math.max(0, files.length - limit),
});
