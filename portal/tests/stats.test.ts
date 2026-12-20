import { describe, expect, it } from "vitest";
import { buckets, niceMax, niceSeconds, shape, type RawStats } from "../lib/trace/stats";

const now = Date.parse("2026-12-17T03:30:00Z"); // 12:30 in Seoul
const none: RawStats = { reviews: 0, deployments: 0, simulated: 0, ok: 0, failed: 0, slowest: null, ai: { modelCalls: 0, cost: null, inputTokens: 0, outputTokens: 0 }, byTime: [], failedSteps: [], slowSteps: [] };

// What the database counts is checked by scripts/check-trace-stats.mjs, on the local stack.
describe("operations statistics", () => {
  it("start each day at midnight where the reader is", () => {
    expect(new Date(buckets("7d", now, 540).starts[6]).toISOString()).toBe("2026-12-16T15:00:00.000Z");
    expect(new Date(buckets("7d", now, 0).starts[6]).toISOString()).toBe("2026-12-17T00:00:00.000Z");
    expect(buckets("24h", now, 540).starts).toHaveLength(24);
  });
  it("keep the days on which nothing ran, and join both kinds of run", () => {
    const { starts } = buckets("7d", now, 540);
    const row = { at: starts[6], ok: 1, failed: 0, open: 0, median: 10 };
    const s = shape({ ...none, reviews: 1, deployments: 2, ok: 2, failed: 1, byTime: [{ ...row, kind: "review" }, { ...row, kind: "deployment", failed: 1, median: null }] }, starts);
    expect(s.byTime).toHaveLength(7);
    expect(s.byTime[6]).toEqual({ at: starts[6], ok: 2, failed: 1, open: 0, median: { review: 10, deployment: null } });
    expect(s.byTime[0]).toMatchObject({ ok: 0, failed: 0, median: { review: null } });
    expect(s).toMatchObject({ total: 3, open: 0 });
    expect(s.successRate).toBeCloseTo(2 / 3);
  });
  it("give no success rate when nothing has finished", () => {
    expect(shape(none, []).successRate).toBeNull();
    expect(shape({ ...none, deployments: 2 }, [])).toMatchObject({ total: 2, open: 2, successRate: null });
  });
  it("round the axis up", () => {
    expect([0, 3, 41, 100].map(niceMax)).toEqual([1, 4, 60, 100]);
    expect([3, 41, 283, 4000].map(niceSeconds)).toEqual([4, 60, 600, 7200]);
  });
});
