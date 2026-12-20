// The whole review with Bedrock replaced by a local function: workflow, limits and what is stored,
// on the local stack's real tables. Everything runs in one transaction that is rolled back.
import { readFileSync } from "node:fs";
import { createDatabaseConnector } from "@aws-amplifygen3/db-js";
import pg from "pg";
import { afterAll, beforeAll, beforeEach, afterEach, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ client: undefined as unknown as import("pg").PoolClient, real: undefined as unknown as import("pg").Pool, useReal: false }));
vi.mock("../../lib/server/db", () => ({
  getPool: async () => (db.useReal ? db.real : db.client),
  async transaction(work: (tx: pg.PoolClient) => Promise<unknown>) {
    const client = db.useReal ? await db.real.connect() : db.client;
    await client.query(db.useReal ? "begin" : "savepoint work");
    try {
      const result = await work(client);
      await client.query(db.useReal ? "commit" : "release savepoint work");
      return result;
    } catch (error) {
      await client.query(db.useReal ? "rollback" : "rollback to savepoint work");
      throw error;
    } finally {
      if (db.useReal) client.release();
    }
  },
}));
const { dailyBudget } = await import("../../lib/server/ai-reviewer");
const { registerApp, retryReview } = await import("../../lib/server/workflow");

const backendUrl = JSON.parse(readFileSync("amplify.local.json", "utf8")).local.endpoint as string;
if (!["localhost", "127.0.0.1"].includes(new URL(backendUrl).hostname)) throw new Error("Local stack only");

const bedrock = vi.fn<(...args: Parameters<typeof fetch>) => Promise<Response>>();
const member = { userId: "", name: "Dana", role: "developer" as const } as Parameters<typeof registerApp>[0];
const source = { type: "zip" as const, fileName: "leave-requests.zip", bytes: new Uint8Array(readFileSync("samples/dist/leave-requests.zip")) };
const rows = async (sql: string, values: unknown[] = []) => (await db.client.query(sql, values)).rows;
const respond = (body: object, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const found = {
  stopReason: "end_turn",
  usage: { inputTokens: 2_000, outputTokens: 1_000, totalTokens: 3_000 },
  output: { message: { role: "assistant", content: [{ text: JSON.stringify({
    summary: "Anyone can read any request.", summaryKo: "누구나 모든 신청을 볼 수 있습니다.",
    findings: [{
      ruleId: "ai/broken-access-control", severity: "critical", filePath: "app/api/leave/route.ts", line: 1, title: "Title", detail: "Detail", suggestion: "Fix",
      ko: { title: "제목", detail: "설명", suggestion: "수정" }, before: "where id = $1\", [id]", after: "where id = $1 and employee_id = $2\", [id, user.id]",
    }],
  }) }] } },
};

beforeAll(async () => {
  db.real = new pg.Pool(await createDatabaseConnector({ backendUrl }).pgConfig());
  member.userId = (await db.real.query("select user_id from public.members where role = 'developer' limit 1")).rows[0].user_id;
});
afterAll(() => db.real.end());
beforeEach(async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubGlobal("fetch", bedrock.mockReset()); // nothing can reach AWS from here
  for (const [name, value] of Object.entries({
    AI_REVIEWER: "bedrock", BEDROCK_MODEL_ID: "jp.anthropic.claude-sonnet-5-5", BEDROCK_REGION: "ap-northeast-1", AWS_PROFILE: "", AWS_ACCESS_KEY_ID: "test", AWS_SECRET_ACCESS_KEY: "test",
    AI_DAILY_MAX_USD: "2", AI_REVIEW_MAX_USD: "0.35",
  })) vi.stubEnv(name, value || undefined);
  db.client = await db.real.connect();
  await db.client.query("begin");
});
afterEach(async () => {
  await db.client.query("rollback");
  db.client.release();
  db.useReal = false;
  vi.unstubAllEnvs();
});

it("stores the finding, its Korean text, the edit, the cost and the trace", async () => {
  bedrock.mockResolvedValueOnce(respond(found));
  const appId = await registerApp(member, { name: "Leave", description: "", dataLevel: "internal" }, source);
  expect(await rows("select status from public.apps where id = $1", [appId])).toEqual([{ status: "awaiting_approval" }]);
  const [review] = await rows("select r.* from public.reviews r join public.submissions s on s.id = r.submission_id where s.app_id = $1", [appId]);
  expect(review).toMatchObject({ ai_mode: "bedrock", ai_status: "completed", ai_summary_localized: { ko: "누구나 모든 신청을 볼 수 있습니다." }, risk_score: 40, risk_band: "high" });
  const [finding] = await rows("select * from public.findings where review_id = $1", [review.id]);
  expect(finding).toMatchObject({ source: "ai", line: 9, localized: { ko: { title: "제목" } }, fix: { after: expect.stringContaining("employee_id = $2") } });
  const [call] = await rows("select c.* from public.ai_calls c join public.submissions s on s.id = c.submission_id where s.app_id = $1", [appId]);
  expect(call).toMatchObject({ cost_usd: "0.015400", input_tokens: 2_000, output_tokens: 1_000 });
  const [span] = await rows("select p.* from public.spans p join public.traces t on t.id = p.trace_id where t.app_id = $1 and p.name = 'ai_review'", [appId]);
  expect(span.attributes).toEqual({ ai_mode: "bedrock", model: "jp.anthropic.claude-sonnet-5-5", findings: 1, input_tokens: 2_000, output_tokens: 1_000, estimated_cost_usd: 0.0154 });
});

it("can be run again after the AI step failed, and not once it has finished", async () => {
  bedrock.mockResolvedValueOnce(respond({ message: "busy" }, 429)).mockResolvedValueOnce(respond(found));
  const appId = await registerApp(member, { name: "Leave", description: "", dataLevel: "internal" }, source);
  const reviews = "select r.ai_status from public.reviews r join public.submissions s on s.id = r.submission_id where s.app_id = $1 order by r.created_at desc";
  expect(await rows(reviews, [appId])).toEqual([{ ai_status: "failed" }]);
  expect(await rows("select p.error_code from public.spans p join public.traces t on t.id = p.trace_id where t.app_id = $1 and p.name = 'ai_review'", [appId])).toEqual([{ error_code: "aiBusy" }]);
  // One transaction has one time, so the first review is moved back to keep the order.
  await rows("update public.reviews set created_at = created_at - interval '1 minute' where submission_id in (select id from public.submissions where app_id = $1)", [appId]);
  await expect(retryReview({ ...member, userId: "someone-else" }, appId)).rejects.toMatchObject({ text: { key: "cannotRerun" } });
  await retryReview(member, appId);
  expect(await rows(reviews, [appId])).toEqual([{ ai_status: "completed" }, { ai_status: "failed" }]);
  await expect(retryReview(member, appId)).rejects.toMatchObject({ text: { key: "alreadyReviewed" } });
});

it("makes no call once the daily limit is used, and still finishes the review", async () => {
  vi.stubEnv("AI_DAILY_MAX_USD", "0.01");
  const appId = await registerApp(member, { name: "Leave", description: "", dataLevel: "internal" }, source);
  expect(bedrock).not.toHaveBeenCalled();
  expect(await rows("select status from public.apps where id = $1", [appId])).toEqual([{ status: "awaiting_approval" }]);
  expect(await rows("select p.error_code from public.spans p join public.traces t on t.id = p.trace_id where t.app_id = $1 and p.name = 'ai_review'", [appId])).toEqual([{ error_code: "aiDailyLimit" }]);
});

it("does not let reviews at the same time pass the limit together", async () => {
  db.useReal = true;
  const [{ id }] = (await db.real.query("select id from public.submissions limit 1")).rows;
  const [{ used }] = (await db.real.query("select coalesce(sum(coalesce(cost_usd, reserved_usd)), 0)::float as used from public.ai_calls where created_at > now() - interval '24 hours'")).rows;
  const model = "concurrency-check";
  try {
    const results = await Promise.allSettled(Array.from({ length: 8 }, () => dailyBudget(id, used + 0.35).reserve(model, 0.1)));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(3);
  } finally {
    await db.real.query("delete from public.ai_calls where model = $1", [model]);
  }
});
