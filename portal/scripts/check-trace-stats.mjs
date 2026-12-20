// Checks what the database function trace_stats counts, on the LOCAL stack. The rows it adds are
// rolled back, so nothing stays.
import { readFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { createDatabaseConnector } from "@aws-amplifygen3/db-js";
import pg from "pg";

const backendUrl = JSON.parse(readFileSync("amplify.local.json", "utf8")).local.endpoint;
if (!["localhost", "127.0.0.1"].includes(new URL(backendUrl).hostname)) throw new Error("Local stack only");
const db = new pg.Client(await createDatabaseConnector({ backendUrl }).pgConfig());
await db.connect();
let failed = 0;
const check = (name, actual, expected) => {
  const ok = isDeepStrictEqual(actual, expected);
  console.log(ok ? "ok  " : "FAIL", name, ok ? "" : `got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`);
  if (!ok) failed++;
};
// Far in the future, where there are no real runs.
const from = Date.parse("2090-01-01T00:00:00Z");
const DAY = 86_400_000;
try {
  await db.query("begin");
  const owner = (await db.query("select user_id from public.members limit 1")).rows[0].user_id;
  const app = (await db.query("insert into public.apps (owner_id, name, data_level) values ($1, 'Trace check', 'internal') returning id", [owner])).rows[0].id;
  const run = async (kind, status, day, seconds, steps = []) => {
    const at = new Date(from + day * DAY + 3_600_000);
    const end = (s) => (s === null ? null : new Date(+at + s * 1000));
    const { id } = (await db.query("insert into public.traces (kind, app_id, status, started_at, ended_at) values ($1, $2, $3, $4, $5) returning id", [kind, app, status, at, end(seconds)])).rows[0];
    for (const [i, [name, state, took, attributes = {}]] of steps.entries()) {
      await db.query("insert into public.spans (trace_id, id, name, status, started_at, ended_at, attributes) values ($1, $2, $3, $4, $5, $6, $7)", [id, String(i).padStart(16, "0"), name, state, at, end(took), attributes]);
    }
  };
  const stats = async (forApp = app) => (await db.query("select public.trace_stats($1, '1 day', $2) as s", [new Date(from), forApp])).rows[0].s;

  const empty = await stats();
  check("an empty period has no slowest run and no cost", [empty.slowest, empty.ai.cost, empty.byTime, empty.ai.modelCalls], [null, null, [], 0]);

  await run("review", "ok", 0, 10, [["read_source", "ok", 1], ["ai_review", "ok", 8, { ai_mode: "stub" }]]);
  await run("review", "ok", 0, 20, [["ai_review", "ok", 15, { ai_mode: "bedrock", input_tokens: 100, output_tokens: 10, estimated_cost_usd: 0.02 }]]);
  await run("review", "error", 1, 30, [["ai_review", "error", 29, { ai_mode: "bedrock" }]]);
  await run("deployment", "running", 1, null);
  await run("review", "ok", -1, 999);
  let s = await stats();
  check("runs before the period are left out", [s.reviews, s.deployments, s.ok, s.failed], [3, 1, 2, 1]);
  check("below 20 runs the slowest is the maximum", s.slowest, { value: 30000, isP95: false });
  check("days, kinds and medians", s.byTime.sort((a, b) => a.at - b.at || a.kind.localeCompare(b.kind)), [
    { at: from, ok: 2, kind: "review", open: 0, failed: 0, median: 15000 },
    { at: from + DAY, ok: 0, kind: "deployment", open: 1, failed: 0, median: null },
    { at: from + DAY, ok: 0, kind: "review", open: 0, failed: 1, median: 30000 },
  ]);
  check("stub reviews are not model calls", s.ai, { cost: 0.02, modelCalls: 2, inputTokens: 100, outputTokens: 10 });
  check("failed steps", s.failedSteps, [{ kind: "review", name: "ai_review", count: 1, value: 1 }]);
  check("slow steps leave failed ones out", s.slowSteps.map((x) => [x.name, x.count, Number(x.value)]), [["ai_review", 2, 15000], ["read_source", 1, 1000]]);

  for (let i = 1; i <= 17; i++) await run("review", "ok", 2, i);
  s = await stats();
  check("from 20 runs on it is the 95th percentile", s.slowest, { value: 20000, isP95: true });
  check("another app counts nothing", (await stats("00000000-0000-0000-0000-000000000000")).reviews, 0);
} finally {
  await db.query("rollback");
  await db.end();
}
process.exitCode = failed ? 1 : 0;
