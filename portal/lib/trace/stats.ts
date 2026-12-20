export const PERIODS = ["24h", "7d", "30d"] as const;
export type Period = (typeof PERIODS)[number];
export type RunKind = "review" | "deployment";

export interface Bucket {
  /** When the hour or day starts. */
  at: number;
  ok: number;
  failed: number;
  /** Still running, or stopped before the end. Neither a success nor a failure. */
  open: number;
  median: Record<RunKind, number | null>;
}
export interface StepStat {
  kind: RunKind;
  name: string;
  count: number;
  /** The 95th percentile, or the maximum when there are too few. */
  value: number;
}

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

export function buckets(period: Period, now: number, offsetMinutes: number): { starts: number[]; size: number } {
  const [size, count] = period === "24h" ? [HOUR, 24] : [DAY, period === "7d" ? 7 : 30];
  // Days start at midnight where the reader is, not in UTC.
  const offset = offsetMinutes * 60_000;
  const last = Math.floor((now + offset) / size) * size - offset;
  return { starts: Array.from({ length: count }, (_, i) => last - (count - 1 - i) * size), size };
}

/** What the database function trace_stats answers with. */
export interface RawStats {
  reviews: number;
  deployments: number;
  /** Deployments that ran against the stand-in and created nothing. */
  simulated: number;
  ok: number;
  failed: number;
  /** The 95th percentile, or the maximum when fewer than 20 runs have finished. */
  slowest: { value: number; isP95: boolean } | null;
  ai: { modelCalls: number; cost: number | null; inputTokens: number; outputTokens: number };
  byTime: { at: number; kind: RunKind; ok: number; failed: number; open: number; median: number | null }[];
  failedSteps: StepStat[];
  slowSteps: StepStat[];
}

/** Adds the hours and days on which nothing ran, and what follows from the counts. */
export function shape(raw: RawStats, starts: number[]) {
  const total = raw.reviews + raw.deployments;
  const done = raw.ok + raw.failed;
  return {
    ...raw,
    total,
    open: total - done,
    /** Null when nothing has finished: that is neither 0% nor 100%. */
    successRate: done === 0 ? null : raw.ok / done,
    byTime: starts.map((at): Bucket => {
      const rows = raw.byTime.filter((b) => b.at === at);
      const sum = (key: "ok" | "failed" | "open") => rows.reduce((n, b) => n + b[key], 0);
      const middle = (kind: RunKind) => rows.find((b) => b.kind === kind)?.median ?? null;
      return { at, ok: sum("ok"), failed: sum("failed"), open: sum("open"), median: { review: middle("review"), deployment: middle("deployment") } };
    }),
  };
}

/** A round number at or above `max`, so that an axis and its middle are easy to read. Half of it is whole, from 2 on. */
export function niceMax(max: number): number {
  if (max <= 0) return 1;
  const power = 10 ** Math.floor(Math.log10(max));
  return [1, 2, 4, 6, 8, 10].map((n) => n * power).find((n) => n >= max)!;
}

/** The same for seconds: from a minute on, round in minutes and hours. */
export function niceSeconds(max: number): number {
  return max <= 10 ? niceMax(max) : ([20, 40, 60, 120, 240, 600, 1200, 2400, 3600].find((n) => n >= max) ?? niceMax(max / 3600) * 3600);
}
