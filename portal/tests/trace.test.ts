import { beforeEach, describe, expect, it, vi } from "vitest";
import { UserError } from "../lib/i18n/text";
import { runReview } from "../lib/review/engine";
import { estimateCost } from "../lib/review/ai/price";
import type { AiReviewer } from "../lib/review/ai/types";
import { Interrupted, openTrace, type TraceSink } from "../lib/trace/trace";

const subject = { kind: "review", appId: "a", submissionId: "s" } as const;
const app = { name: "Payroll", description: "", dataLevel: "restricted" } as const;
const secret = "AKIA" + "Z7Q4M2N8P6R3T5V9";
const tree = { files: [{ path: "app/api/pay/route.ts", content: `const key = "${secret}";\nexport async function GET() { return Response.json({}) }` }], skipped: [] };

let written: unknown[][];
let sink: TraceSink;
beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  written = [];
  const record = (name: string) => async (...args: unknown[]) => void written.push([name, ...args]);
  sink = {
    open: async (...args) => (written.push(["open", ...args]), "t1"),
    close: record("close"), openSpan: record("openSpan"), closeSpan: record("closeSpan"),
  };
});

describe("traces", () => {
  it("record each step of a review, and nothing of the source or the answer", async () => {
    const reviewer: AiReviewer = {
      mode: "bedrock", model: "jp.anthropic.claude-sonnet-5-5",
      review: async () => ({ summary: "MODEL ANSWER", findings: [], usage: { inputTokens: 1_000_000, outputTokens: 100_000 } }),
    };
    const trace = await openTrace(() => sink, subject);
    await runReview(tree, app, reviewer, trace);
    await trace.end("ok");
    const closed = written.filter(([name]) => name === "closeSpan");
    expect(written.filter(([name]) => name === "openSpan").map((w) => w[3])).toEqual(["static_checks", "mask_secrets", "ai_review"]);
    expect(closed.map((w) => w[3])).toEqual(["ok", "ok", "ok"]);
    expect(closed[2][5]).toMatchObject({ input_tokens: 1_000_000, output_tokens: 100_000, estimated_cost_usd: expect.closeTo(3.3, 5) });
    const all = JSON.stringify(written);
    for (const private_ of [secret, "MODEL ANSWER", "Response.json", "app/api/pay", "Payroll"]) expect(all).not.toContain(private_);
  });

  it("drop facts that are not on the list, and facts of the wrong type", async () => {
    const trace = await openTrace(() => sink, subject);
    await trace.step("ai_review", (note) => note({ findings: 2, prompt: "secret text", model: { text: "x" }, score: "high" } as never));
    expect(written.at(-1)?.[5]).toEqual({ findings: 2 });
  });

  it("keep a code of an error and never its message", async () => {
    const trace = await openTrace(() => sink, subject);
    await expect(trace.step("uploading", () => { throw new Error(`failed on ${secret}`); })).rejects.toThrow(secret);
    expect(written.at(-1)?.slice(3, 5)).toEqual(["error", "Error"]);
    await expect(trace.step("building", () => { throw new UserError("buildFailed", { reason: secret }); })).rejects.toThrow();
    expect(written.at(-1)?.slice(3, 5)).toEqual(["error", "buildFailed"]);
    await expect(trace.step("building", () => { throw new Interrupted(); })).rejects.toThrow();
    expect(written.at(-1)?.slice(3, 5)).toEqual(["interrupted", null]);
    expect(JSON.stringify(written)).not.toContain(secret);
  });

  it("never stop the work, whether the store is down from the start or fails later", async () => {
    const down = await openTrace(() => Promise.reject(new Error("no database")), subject);
    expect(await down.step("read_source", () => 7)).toBe(7);
    await down.end("ok");
    sink.openSpan = sink.closeSpan = sink.close = () => Promise.reject(new Error("gone"));
    const later = await openTrace(() => sink, subject);
    expect((await runReview(tree, app, undefined, later)).findings.length).toBeGreaterThan(0);
    await later.end("ok");
  });

  it("do not show an unknown price as zero", () => {
    expect(estimateCost("some-other-model", { inputTokens: 10, outputTokens: 10 })).toBeUndefined();
    expect(estimateCost(null, { inputTokens: 10, outputTokens: 10 })).toBeUndefined();
  });
});
