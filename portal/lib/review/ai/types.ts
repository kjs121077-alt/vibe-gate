import { UserError, type ErrorKey, type Localized, type SummaryKey, type Values } from "../../i18n/text";
import type { DataLevel, Finding, SourceFile } from "../types";

export interface AiReviewInput {
  appName: string;
  description: string;
  dataLevel: DataLevel;
  /** Already redacted: the engine masks detected secrets before any reviewer sees the source. */
  files: SourceFile[];
  staticFindings: Finding[];
}

/** What a call was billed for. */
export interface Usage {
  inputTokens: number;
  outputTokens: number;
}

export interface AiReviewResult {
  summary: string;
  summaryLocalized?: Localized<SummaryKey, string>;
  findings: Omit<Finding, "source">[];
  /** Missing when no model was called. */
  usage?: Usage;
}

export interface AiReviewer {
  /** Recorded with every review and shown in the UI, so a stubbed review never passes as a real one. */
  mode: "stub" | "bedrock";
  model: string | null;
  review(input: AiReviewInput): Promise<AiReviewResult>;
}

/** Holds money back before a paid call, and records afterwards what the call cost. */
export interface AiBudget {
  /** Throws when the daily limit leaves no room for `maxUsd`. */
  reserve(model: string, maxUsd: number): Promise<{ settle(costUsd: number, usage?: Usage): Promise<void> }>;
}

/** The AI step stopped for a known reason. A refused or cut-off answer is billed, so it keeps its usage. */
export class AiReviewError extends UserError {
  readonly usage?: Usage;
  constructor(key: Extract<ErrorKey, `ai${string}`>, usage?: Usage, values?: Values) {
    super(key, values);
    this.usage = usage;
  }
}
