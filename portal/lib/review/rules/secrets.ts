import { findingText } from "../finding";
import type { Finding, SourceFile } from "../types";
import { LOCK_FILE, lineAt } from "../text";

interface SecretPattern {
  id: string;
  severity: "critical" | "high";
  /** Group 1, when present, is the secret itself; otherwise the whole match is. */
  regex: RegExp;
  /** Generic patterns skip obvious placeholders; provider formats never do. */
  generic?: boolean;
}

const PATTERNS: SecretPattern[] = [
  { id: "aws-access-key", severity: "critical", regex: /\b((?:AKIA|ASIA)[A-Z0-9]{16})\b/g },
  { id: "aws-secret-key", severity: "critical", regex: /aws_?secret_?(?:access_?)?key["']?\s*[:=]\s*["'`]?([A-Za-z0-9/+=]{40})(?![A-Za-z0-9/+=])/gi },
  { id: "private-key", severity: "critical", regex: /-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----/g },
  { id: "github-token", severity: "critical", regex: /\b(gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{50,})\b/g },
  { id: "slack-token", severity: "critical", regex: /\b(xox[abprs]-[A-Za-z0-9-]{10,})/g },
  { id: "google-api-key", severity: "critical", regex: /\b(AIza[0-9A-Za-z_-]{35})\b/g },
  { id: "llm-api-key", severity: "critical", regex: /\b(sk-[A-Za-z0-9_-]{20,})/g },
  { id: "db-url-password", severity: "critical", regex: /\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis):\/\/[^\s:@/"'`]*:([^\s@"'`$<{]{3,})@/g, generic: true },
  { id: "hardcoded-credential", severity: "high", regex: /\b[\w-]*(?:api[_-]?key|secret|passw(?:or)?d|access[_-]?token|auth[_-]?token|private[_-]?key)[\w-]*["']?\s*(?::\s*string\s*)?[:=]\s*["'`]([^"'`\s$]{8,})["'`]/gi, generic: true },
  { id: "hardcoded-credential", severity: "high", regex: /^[ \t]*(?:export[ \t]+)?[A-Z0-9_]*(?:API_?KEY|SECRET|PASSWORD|TOKEN)[A-Z0-9_]*[ \t]*=[ \t]*([^\s"'`$#]{8,})[ \t]*$/gm, generic: true },
];

const PLACEHOLDER = /^(?:x+|\*+|\.+|change[-_]?me.*|placeholder.*|replace[-_]?me.*|your[-_].*|<.*>|todo.*|password|undefined|null|process\.env.*|import\.meta.*)$/i;
const EXAMPLE_ENV = /(^|\/)\.env\.(example|sample|template)$/i;
const ENV_FILE = /(^|\/)\.env(\.[\w-]+)?$/i;

export interface SecretMatch {
  pattern: SecretPattern;
  start: number;
  end: number;
}

export function findSecrets(content: string): SecretMatch[] {
  const found: SecretMatch[] = [];
  for (const pattern of PATTERNS) {
    for (const m of content.matchAll(pattern.regex)) {
      const value = m[1] ?? m[0];
      if (pattern.generic && PLACEHOLDER.test(value)) continue;
      const start = m.index + m[0].lastIndexOf(value);
      const end = start + value.length;
      // Patterns run from specific to generic; the first one to claim a value names it.
      if (found.some((f) => start < f.end && end > f.start)) continue;
      found.push({ pattern, start, end });
    }
  }
  return found.sort((a, b) => a.start - b.start);
}

/** Provider keys keep their public prefix (AKIA, ghp_), which helps find them; passwords keep nothing. */
function maskSecret(value: string, pattern: SecretPattern): string {
  const prefix = pattern.generic || pattern.id === "aws-secret-key" ? "" : `${value.slice(0, 4)}…`;
  return `${prefix}[masked, ${value.length} chars]`;
}

/** Replaces every detected secret, so source can be shown or sent to a model. Newlines are kept. */
export function redactSecrets(content: string): string {
  let out = "";
  let at = 0;
  for (const { pattern, start, end } of findSecrets(content)) {
    let stop = end;
    if (pattern.id === "private-key") {
      const close = /-----END (?:[A-Z]+ )*PRIVATE KEY-----/.exec(content.slice(end));
      stop = close ? end + close.index + close[0].length : content.length;
    }
    if (start < at) continue;
    const secret = content.slice(start, stop);
    out += content.slice(at, start) + maskSecret(secret.split("\n")[0], pattern) + "\n".repeat(secret.split("\n").length - 1);
    at = stop;
  }
  return out + content.slice(at);
}

export function checkSecrets(files: SourceFile[]): Finding[] {
  const findings: Finding[] = [];
  for (const file of files) {
    if (LOCK_FILE.test(file.path)) continue;
    if (ENV_FILE.test(file.path) && !EXAMPLE_ENV.test(file.path)) {
      findings.push({
        source: "static",
        ruleId: "secrets/env-file",
        severity: "medium",
        filePath: file.path,
        ...findingText("envFile"),
      });
    }
    const redacted = redactSecrets(file.content).split("\n");
    for (const { pattern, start } of findSecrets(file.content)) {
      const line = lineAt(file.content, start);
      findings.push({
        source: "static",
        ruleId: `secrets/${pattern.id}`,
        severity: pattern.severity,
        filePath: file.path,
        line,
        evidence: redacted[line - 1]?.trim().slice(0, 200),
        ...findingText("secret", { kind: pattern.id.replaceAll("-", "_") }),
      });
    }
    for (const m of file.content.matchAll(/\b(?:NEXT_PUBLIC|VITE|PUBLIC)_\w*(?:SECRET|PASSWORD|PRIVATE_KEY|SERVICE_ROLE)\w*/g)) {
      const line = lineAt(file.content, m.index);
      findings.push({
        source: "static",
        ruleId: "secrets/public-env",
        severity: "high",
        filePath: file.path,
        line,
        evidence: redacted[line - 1]?.trim().slice(0, 200),
        ...findingText("publicEnv", { name: m[0] }),
      });
    }
  }
  return findings;
}
