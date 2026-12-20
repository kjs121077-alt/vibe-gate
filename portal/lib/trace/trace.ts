import { randomBytes } from "node:crypto";
import type pg from "pg";
import { UserError } from "../i18n/text";

/** The only facts a trace may hold. Source, prompts, answers and tool input have no place here. */
interface Attributes {
  version?: number;
  files_read?: number;
  files_skipped?: number;
  findings?: number;
  score?: number;
  mode?: string;
  ai_mode?: string;
  ai_status?: string;
  model?: string;
  input_tokens?: number;
  output_tokens?: number;
  estimated_cost_usd?: number;
  amplify_deployment_id?: string;
}
const ALLOWED: Record<keyof Attributes, "number" | "string"> = {
  version: "number", files_read: "number", files_skipped: "number", findings: "number", score: "number", mode: "string", ai_mode: "string", ai_status: "string",
  model: "string", input_tokens: "number", output_tokens: "number", estimated_cost_usd: "number", amplify_deployment_id: "string",
};

export type Step =
  | "read_source" | "static_checks" | "mask_secrets" | "ai_review" | "save_result"
  | "preparing" | "securing" | "uploading" | "building" | "verifying";
export type TraceEnd = "ok" | "error" | "interrupted" | "blocked";
export type TraceSubject = { kind: "review"; appId: string; submissionId: string } | { kind: "deployment"; appId: string; deploymentId: string };

/** Thrown to stop early on purpose, so the step reads as interrupted and not as failed. */
export class Interrupted extends Error {}

export interface TraceSink {
  open(subject: TraceSubject, attributes: object): Promise<string>;
  close(traceId: string, status: TraceEnd, errorCode: string | null, attributes: object): Promise<void>;
  openSpan(traceId: string, spanId: string, name: Step, startedAt: Date): Promise<void>;
  closeSpan(traceId: string, spanId: string, status: TraceEnd, errorCode: string | null, attributes: object, endedAt: Date): Promise<void>;
}

export interface Trace {
  /** Runs `work` as one timed step. Its result and its error pass through unchanged. */
  step<T>(name: Step, work: (note: (attributes: Attributes) => void) => T | Promise<T>): Promise<T>;
  end(status: TraceEnd, error?: unknown, attributes?: Attributes): Promise<void>;
}

export const NO_TRACE: Trace = { step: async (_, work) => work(() => {}), end: async () => {} };

/** A code, never a message: messages can quote the source or an ARN. */
export function errorCode(error: unknown): string | null {
  if (error === undefined) return null;
  const code = error instanceof UserError ? error.text.key : error instanceof Error ? error.name : "unknown";
  return code.slice(0, 100);
}

export function allowed(attributes: object): Record<string, string | number> {
  const kept: Record<string, string | number> = {};
  for (const [name, value] of Object.entries(attributes)) {
    if (Object.hasOwn(ALLOWED, name) && typeof value === ALLOWED[name as keyof Attributes]) kept[name] = typeof value === "string" ? value.slice(0, 200) : value;
  }
  return kept;
}

/** Tracing never gets in the way: when the sink fails, the work goes on without a trace. */
export async function openTrace(sink: () => TraceSink | Promise<TraceSink>, subject: TraceSubject, attributes: Attributes = {}): Promise<Trace> {
  let traceId: string | null = null;
  let target: TraceSink | undefined;
  const write = async (what: (to: TraceSink, id: string) => Promise<void>) => {
    if (!target || !traceId) return;
    await what(target, traceId).catch((error) => console.error("A trace could not be written", errorCode(error)));
  };
  try {
    target = await sink();
    traceId = await target.open(subject, allowed(attributes));
  } catch (error) {
    console.error("A trace could not be started", errorCode(error));
  }
  return {
    async step(name, work) {
      const spanId = randomBytes(8).toString("hex");
      const noted: Attributes = {};
      await write((to, id) => to.openSpan(id, spanId, name, new Date()));
      try {
        const result = await work((more) => void Object.assign(noted, more));
        const endedAt = new Date();
        await write((to, id) => to.closeSpan(id, spanId, "ok", null, allowed(noted), endedAt));
        return result;
      } catch (error) {
        const endedAt = new Date();
        const stopped = error instanceof Interrupted;
        await write((to, id) => to.closeSpan(id, spanId, stopped ? "interrupted" : "error", stopped ? null : errorCode(error), allowed(noted), endedAt));
        throw error;
      }
    },
    end: (status, error, more = {}) => write((to, id) => to.close(id, status, errorCode(error), allowed(more))),
  };
}

const KEEP_DAYS = 30;

export function createTraceSink(pool: pg.Pool): TraceSink {
  return {
    async open(subject, attributes) {
      await pool.query("delete from public.traces where started_at < now() - make_interval(days => $1)", [KEEP_DAYS]);
      // A run that died left its steps open. The next run of the same job closes them.
      const { rows } = await pool.query<{ id: string }>(
        `insert into public.traces (kind, app_id, submission_id, deployment_id, attributes) values ($1, $2, $3, $4, $5)
         on conflict (deployment_id) do update set status = 'running', ended_at = null, error_code = null returning id`,
        [subject.kind, subject.appId, subject.kind === "review" ? subject.submissionId : null, subject.kind === "deployment" ? subject.deploymentId : null, JSON.stringify(attributes)],
      );
      await pool.query("update public.spans set status = 'interrupted', ended_at = greatest(started_at, now()) where trace_id = $1 and status = 'running'", [rows[0].id]);
      return rows[0].id;
    },
    async close(traceId, status, code, attributes) {
      await pool.query("update public.traces set status = $2, error_code = $3, attributes = attributes || $4::jsonb, ended_at = clock_timestamp() where id = $1", [
        traceId, status, code, JSON.stringify(attributes),
      ]);
    },
    async openSpan(traceId, spanId, name, startedAt) {
      await pool.query("insert into public.spans (trace_id, id, name, started_at) values ($1, $2, $3, $4)", [traceId, spanId, name, startedAt]);
    },
    async closeSpan(traceId, spanId, status, code, attributes, endedAt) {
      await pool.query("update public.spans set status = $3, error_code = $4, attributes = $5, ended_at = $6 where trace_id = $1 and id = $2", [
        traceId, spanId, status, code, JSON.stringify(attributes), endedAt,
      ]);
    },
  };
}
