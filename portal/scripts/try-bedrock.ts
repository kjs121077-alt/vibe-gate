// Reviews the sample apps with a real model, to compare models on cost, time and what they find.
// Without --pay it calls nothing and prints the most each review can cost.
//   npm run review:samples -- --model jp.anthropic.claude-sonnet-5-5 [--sample leave-requests] [--pay] [--raw answers.jsonl]
import { appendFileSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { parseArgs } from "node:util";
import { buildRequest, createBedrockReviewer } from "../lib/review/ai/bedrock";
import { estimateCost } from "../lib/review/ai/price";
import type { AiReviewInput, AiReviewResult } from "../lib/review/ai/types";
import { runReview } from "../lib/review/engine";
import type { SourceFile } from "../lib/review/types";

const { values } = parseArgs({
  options: {
    model: { type: "string", default: "jp.anthropic.claude-sonnet-5-5" },
    region: { type: "string", default: "ap-northeast-1" },
    sample: { type: "string", multiple: true, default: ["payroll-vulnerable", "leave-requests", "payroll-fixed"] },
    max: { type: "string", default: "0.35" },
    pay: { type: "boolean", default: false },
    raw: { type: "string" },
  },
});
const maxUsd = Number(values.max);
if (!(maxUsd > 0)) throw new Error("--max has to be a number above 0");

const walk = (dir: string): string[] => readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? walk(join(dir, n)) : [join(dir, n)]));
/** The README files of the payroll samples name the mistakes, so they are not part of the test. */
const files = (name: string): SourceFile[] => walk(join("samples", name)).map((p) => ({ path: relative(join("samples", name), p), content: readFileSync(p, "utf8") })).filter((f) => f.path !== "README.md");

/** Keeps Bedrock's answers as they came, to see what the model said before anything is checked or dropped. */
const keepRaw: typeof fetch = async (...request) => {
  const response = await fetch(...request);
  appendFileSync(values.raw!, `${await response.clone().text()}\n`);
  return response;
};

let total = 0;
for (const name of values.sample) {
  const app = { name, description: "", dataLevel: "confidential" as const };
  const tree = { files: files(name), skipped: [] };
  let sent: AiReviewInput | undefined;
  let answer: AiReviewResult | undefined;
  const reviewer = values.pay ? createBedrockReviewer({ model: values.model, region: values.region, maxUsd, timeoutMs: 180_000, fetch: values.raw ? keepRaw : undefined }) : undefined;
  const started = Date.now();
  const report = await runReview(tree, app, {
    mode: "bedrock",
    model: values.model,
    async review(input) {
      sent = input;
      return (answer = reviewer ? await reviewer.review(input) : { summary: "", findings: [] });
    },
  });
  const plan = buildRequest(sent!, values.model, maxUsd);
  if (!values.pay) {
    total += plan.maxCostUsd;
    console.log(`${name}: ${plan.included.length} files, at most ${plan.maxInputTokens} input tokens, at most $${plan.maxCostUsd.toFixed(4)}`);
    continue;
  }
  const cost = answer?.usage && estimateCost(values.model, answer.usage);
  total += cost ?? plan.maxCostUsd;
  console.log(`\n${name}: ${report.ai.status}, ${((Date.now() - started) / 1000).toFixed(1)} s, ${JSON.stringify(answer?.usage ?? null)}, $${cost?.toFixed(4) ?? "unknown"}`);
  console.log(report.ai.summary);
  for (const f of report.findings.filter((x) => x.source === "ai")) console.log(`  ${f.severity} ${f.ruleId} ${f.filePath ?? ""}:${f.line ?? ""} ${f.title}${f.fix ? " [edit]" : ""}`);
}
console.log(`\n${values.pay ? "Estimated cost" : "Nothing was called. Most this can cost"}: $${total.toFixed(4)} (${values.model})`);
