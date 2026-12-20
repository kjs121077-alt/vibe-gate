import { stubReviewer } from "./ai/stub";
import { errorCode, NO_TRACE, type Trace } from "../trace/trace";
import { estimateCost } from "./ai/price";
import { AiReviewError, type AiReviewer, type AiReviewResult, type Usage } from "./ai/types";
import { findingText } from "./finding";
import { checkAuth } from "./rules/auth";
import { checkCode } from "./rules/code";
import { checkSecrets, redactSecrets } from "./rules/secrets";
import { score } from "./score";
import type { DataLevel, Finding, RiskBand, ScoredFinding, SourceTree } from "./types";

/** Change this whenever a rule or weight changes: it is stored with every review. */
export const ENGINE_VERSION = "2026.12.4";

export interface ReviewReport {
  engineVersion: string;
  score: number;
  band: RiskBand;
  findings: ScoredFinding[];
  filesReviewed: number;
  filesSkipped: number;
  ai: { mode: "stub" | "bedrock"; model: string | null; status: "completed" | "failed"; summary: string; summaryLocalized?: AiReviewResult["summaryLocalized"] };
}

export async function runReview(
  tree: SourceTree,
  app: { name: string; description: string; dataLevel: DataLevel },
  reviewer: AiReviewer = stubReviewer,
  trace: Trace = NO_TRACE,
): Promise<ReviewReport> {
  const staticFindings = await trace.step("static_checks", (note) => {
    const found = [...checkSecrets(tree.files), ...checkAuth(tree.files), ...checkCode(tree.files, tree.skipped)].map(
      // Evidence from any rule can sit on the same line as a secret.
      (f) => (f.evidence ? { ...f, evidence: redactSecrets(f.evidence) } : f),
    );
    note({ findings: found.length });
    return found;
  });
  const masked = await trace.step("mask_secrets", () => tree.files.map((f) => ({ path: f.path, content: redactSecrets(f.content) })));

  let aiFindings: Finding[] = [];
  let ai: ReviewReport["ai"];
  try {
    const result = await trace.step("ai_review", async (note) => {
      note({ ai_mode: reviewer.mode, model: reviewer.model ?? undefined });
      const noteUsage = (usage?: Usage) =>
        usage && note({ input_tokens: usage.inputTokens, output_tokens: usage.outputTokens, estimated_cost_usd: estimateCost(reviewer.model, usage) });
      try {
        const answer = await reviewer.review({ appName: app.name, description: app.description, dataLevel: app.dataLevel, files: masked, staticFindings });
        note({ findings: answer.findings.length });
        noteUsage(answer.usage);
        return answer;
      } catch (error) {
        // An answer that could not be used was still paid for.
        if (error instanceof AiReviewError) noteUsage(error.usage);
        throw error;
      }
    });
    // The AI step can only add findings. It has no way to remove one or to lower the score.
    aiFindings = result.findings.map((f) => ({ ...f, source: "ai" }));
    ai = { mode: reviewer.mode, model: reviewer.model, status: "completed", summary: result.summary, summaryLocalized: result.summaryLocalized };
  } catch (error) {
    console.error("AI review failed", errorCode(error));
    ai = { mode: reviewer.mode, model: reviewer.model, status: "failed", summary: "" };
    aiFindings = [
      {
        source: "ai",
        ruleId: "review/ai-unavailable",
        severity: "medium",
        ...findingText("aiUnavailable"),
      },
    ];
  }

  const scored = score([...staticFindings, ...aiFindings], app.dataLevel);
  return {
    engineVersion: ENGINE_VERSION,
    score: scored.score,
    band: scored.band,
    findings: scored.findings,
    filesReviewed: tree.files.length,
    filesSkipped: tree.skipped.length,
    ai,
  };
}
