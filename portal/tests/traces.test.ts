import { describe, expect, it } from "vitest";
import { cursor, idRange, readFilters } from "../lib/trace/filters";
import { timeline } from "../lib/trace/timeline";

const id = "947da965-5eff-406e-8a21-47d8a00e9214";

describe("trace filters", () => {
  it("leave out what they do not know", () => {
    expect(readFilters({})).toEqual({ id: null, period: "30d", app: null, kind: null, status: null, atLeast: null, failedStep: null, after: null });
    expect(readFilters({ app: "x,or(1)", kind: "agent", status: ["ok"], atLeast: "-5", failedStep: "a),id.gt.0", after: `2026-12-17",id.gt.0~${id}`, period: "9y" })).toEqual(readFilters({}));
  });
  it("read what the list itself writes", () => {
    expect(readFilters({ app: id, kind: "review", status: "error", atLeast: "10000", failedStep: "ai_review", period: "24h" })).toMatchObject({ app: id, kind: "review", status: "error", atLeast: 10000, failedStep: "ai_review", period: "24h" });
    expect(readFilters({ after: cursor({ started_at: "2026-12-17T03:09:11.123456+00:00", id }) }).after).toEqual({ startedAt: "2026-12-17T03:09:11.123456Z", id });
  });
  it("find an ID by its start", () => {
    expect(idRange("947da965")).toEqual(["947da965-0000-0000-0000-000000000000", "947da965-ffff-ffff-ffff-ffffffffffff"]);
    expect(idRange(id)).toEqual([id, id]);
    for (const bad of ["947", "hello", `${id}0`, "%%%%"]) expect(idRange(bad)).toBeNull();
  });
});

describe("a run's timeline", () => {
  const at = (s: number) => new Date(Date.parse("2026-12-17T00:00:00Z") + s * 1000).toISOString();
  it("places steps and finds the time between them", () => {
    const { steps, total, between } = timeline({ started_at: at(0), ended_at: at(10) }, [
      { started_at: at(0), ended_at: at(2) },
      { started_at: at(5), ended_at: at(10) },
    ]);
    expect(total).toBe(10_000);
    expect(between).toBe(3_000);
    expect(steps.map((s) => [s.left, s.width, s.ms])).toEqual([[0, 20, 2000], [50, 50, 5000]]);
  });
  it("counts steps that overlap once", () => {
    expect(timeline({ started_at: at(0), ended_at: at(10) }, [{ started_at: at(0), ended_at: at(8) }, { started_at: at(2), ended_at: at(4) }]).between).toBe(2_000);
  });
  it("ends an unfinished run at its last sign of life", () => {
    const { steps, total } = timeline({ started_at: at(0), ended_at: null }, [{ started_at: at(0), ended_at: at(4) }, { started_at: at(4), ended_at: null }]);
    expect(total).toBe(4_000);
    expect(steps[1]).toMatchObject({ left: 100, width: 0 });
  });
  it("survives a run without length, and a step that starts before it", () => {
    expect(timeline({ started_at: at(0), ended_at: at(0) }, [])).toEqual({ steps: [], total: 0, between: 0 });
    expect(timeline({ started_at: at(1), ended_at: at(3) }, [{ started_at: at(0), ended_at: at(2) }]).steps[0]).toMatchObject({ left: 0, width: 50 });
  });
});
