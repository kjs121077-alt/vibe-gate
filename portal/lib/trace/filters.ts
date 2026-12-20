import { PERIODS, type Period, type RunKind } from "./stats";

export const KINDS = ["review", "deployment"] as const satisfies RunKind[];
export const STATUSES = ["error", "ok", "interrupted", "running"] as const;
export type RunStatus = (typeof STATUSES)[number];
/** Choices for "at least this long", in milliseconds. */
export const AT_LEAST = [1_000, 10_000, 60_000, 300_000];

export interface TraceFilters {
  /** The start of a trace ID. A search looks at every trace, so it stands alone. */
  id: string | null;
  period: Period;
  app: string | null;
  kind: RunKind | null;
  status: RunStatus | null;
  atLeast: number | null;
  /** Runs in which this step failed. */
  failedStep: string | null;
  /** Continue after this trace. */
  after: { startedAt: string; id: string } | null;
}

type Query = Record<string, string | string[] | undefined>;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

/** Reads the address. Whatever it does not know is left out, so nothing unchecked reaches the database. */
export function readFilters(query: Query): TraceFilters {
  const text = (name: string) => (typeof query[name] === "string" ? (query[name] as string).trim() : "");
  const one = <T extends string>(name: string, of: readonly T[]) => of.find((v) => v === text(name)) ?? null;
  const id = text("id").toLowerCase();
  const [startedAt = "", last = ""] = text("after").split("~");
  return {
    id: id.slice(0, 60) || null,
    period: one("period", PERIODS) ?? "30d",
    app: UUID.test(text("app")) ? text("app") : null,
    kind: one("kind", KINDS),
    status: one("status", STATUSES),
    atLeast: /^[1-9]\d{0,8}$/.test(text("atLeast")) ? Number(text("atLeast")) : null,
    failedStep: /^[a-z_]{1,60}$/.test(text("failedStep")) ? text("failedStep") : null,
    after: /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d{1,6})?Z$/.test(startedAt) && !Number.isNaN(Date.parse(startedAt)) && UUID.test(last) ? { startedAt, id: last } : null,
  };
}

/** The address of a page that starts after this trace. Keeps microseconds: without them rows would repeat or go missing. */
export const cursor = (trace: { started_at: string; id: string }) => `${trace.started_at.replace(/\+00:00$/, "Z")}~${trace.id}`;

/** First and last possible ID that starts like this, so that the primary key finds it. Null when it cannot be an ID. */
export function idRange(start: string): [string, string] | null {
  const hex = start.replaceAll("-", "");
  if (!/^[0-9a-f]{4,32}$/.test(hex)) return null;
  const fill = (with_: string) => hex.padEnd(32, with_).replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
  return [fill("0"), fill("f")];
}
