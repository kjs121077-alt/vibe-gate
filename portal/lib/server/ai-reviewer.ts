import "server-only";
import { createBedrockReviewer } from "../review/ai/bedrock";
import { stubReviewer } from "../review/ai/stub";
import { AiReviewError, type AiBudget, type AiReviewer } from "../review/ai/types";
import { getPool, transaction } from "./db";

/** The stub, unless AI_REVIEWER=bedrock. A wrong setting stops the review instead of falling back to the stub. */
export function chooseReviewer(submissionId: string, env: NodeJS.ProcessEnv = process.env): AiReviewer {
  if (env.AI_REVIEWER !== "bedrock") return stubReviewer;
  const model = env.BEDROCK_MODEL_ID ?? env.AI_MODEL_ID;
  if (!model) throw new Error("AI_REVIEWER=bedrock needs BEDROCK_MODEL_ID or AI_MODEL_ID");
  return createBedrockReviewer({
    model,
    region: env.BEDROCK_REGION,
    maxUsd: positive(env, "AI_REVIEW_MAX_USD"),
    timeoutMs: (positive(env, "AI_TIMEOUT_SECONDS") ?? 50) * 1000,
    budget: dailyBudget(submissionId, positive(env, "AI_DAILY_MAX_USD") ?? 2),
  });
}

function positive(env: NodeJS.ProcessEnv, name: string): number | undefined {
  if (!env[name]) return undefined;
  const value = Number(env[name]);
  if (!Number.isFinite(value) || value <= 0) throw new Error(`${name} has to be a number above 0`);
  return value;
}

/**
 * Counts the last 24 hours. A call is counted at the most it can cost until its real cost is
 * known, so calls that run at the same time, or never report back, cannot pass the limit.
 */
export function dailyBudget(submissionId: string, maxUsd: number): AiBudget {
  return {
    async reserve(model, reservedUsd) {
      const id = await transaction(async (tx) => {
        await tx.query("select pg_advisory_xact_lock(7204712)"); // one at a time, so two calls cannot both take the last of it
        const { rows } = await tx.query<{ id: string }>(
          `insert into public.ai_calls (submission_id, model, reserved_usd)
           select $1, $2, $3::numeric
            where (select coalesce(sum(coalesce(cost_usd, reserved_usd)), 0) from public.ai_calls where created_at > now() - interval '24 hours') + $3::numeric <= $4::numeric
           returning id`,
          [submissionId, model, reservedUsd.toFixed(6), maxUsd],
        );
        return rows[0]?.id;
      });
      if (!id) throw new AiReviewError("aiDailyLimit");
      return {
        async settle(costUsd, usage) {
          await (await getPool()).query("update public.ai_calls set cost_usd = $2, input_tokens = $3, output_tokens = $4 where id = $1", [id, costUsd.toFixed(6), usage?.inputTokens ?? null, usage?.outputTokens ?? null]);
        },
      };
    },
  };
}
