import type { FindingKey, FindingText, Localized } from "../i18n/text";

export const SEVERITIES = ["critical", "high", "medium", "low"] as const;
export type Severity = (typeof SEVERITIES)[number];

export const DATA_LEVELS = ["public", "internal", "confidential", "restricted"] as const;
export type DataLevel = (typeof DATA_LEVELS)[number];

export type RiskBand = "low" | "medium" | "high" | "critical";

export const ROLES = ["developer", "reviewer", "operator"] as const;
export type Role = (typeof ROLES)[number];

export interface SourceFile {
  path: string;
  content: string;
}

/** A file in the archive that no check has read, and why. */
export interface SkippedFile {
  path: string;
  reason: "dependency" | "binary" | "too_large";
}

export interface SourceTree {
  files: SourceFile[];
  skipped: SkippedFile[];
}

export interface Finding {
  source: "static" | "ai";
  ruleId: string;
  severity: Severity;
  title: string;
  detail: string;
  filePath?: string;
  line?: number;
  /** A short excerpt. Secret values are always masked before they get here. */
  evidence?: string;
  suggestion: string;
  localized?: Localized<FindingKey, FindingText>;
  /** A small edit from the AI review. `before` is in the reviewed file word for word; nobody has run `after`. */
  fix?: { before: string; after: string };
}

export interface ScoredFinding extends Finding {
  points: number;
}
