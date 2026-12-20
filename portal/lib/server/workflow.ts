import "server-only";
import { createHash } from "node:crypto";
import { runReview, type ReviewReport } from "../review/engine";
import { fetchRepo, parseRepoUrl } from "../review/github";
import { checkDecision } from "../review/policy";
import { readArchive } from "../review/source";
import type { DataLevel, Severity } from "../review/types";
import { UserError, type UserText } from "../i18n/text";
import { createTraceSink, openTrace } from "../trace/trace";
import { chooseReviewer } from "./ai-reviewer";
import { getPool, transaction, type Tx } from "./db";
import type { Member } from "./session";

/** The request was understood and refused. */
export class WorkflowError extends UserError {}

export type SourceInput = { type: "zip"; fileName: string; bytes: Uint8Array } | { type: "github"; url: string };

interface Snapshot {
  type: "zip" | "github";
  label: string;
  commitSha: string | null;
  bytes: Uint8Array;
  sha256: string;
}

async function takeSnapshot(input: SourceInput): Promise<Snapshot> {
  let source: Omit<Snapshot, "sha256">;
  if (input.type === "github") {
    const repo = parseRepoUrl(input.url);
    const { commitSha, bytes } = await fetchRepo(repo);
    source = { type: "github", label: `github.com/${repo.owner}/${repo.repo}`, commitSha, bytes };
  } else {
    source = { type: "zip", label: input.fileName.slice(0, 200), commitSha: null, bytes: input.bytes };
  }
  readArchive(source.bytes); // refuses an unusable archive before anything is stored
  return { ...source, sha256: createHash("sha256").update(source.bytes).digest("hex") };
}

export async function audit(tx: Tx, actor: Member | null, action: string, app: { id: string; name: string }, details: object) {
  await tx.query("insert into public.audit_log (actor_id, actor_name, action, app_id, app_name, details) values ($1, $2, $3, $4, $5, $6)", [
    actor?.userId ?? null,
    actor?.name ?? "Vibe Gate",
    action,
    app.id,
    app.name,
    JSON.stringify(details),
  ]);
}

async function storeSubmission(tx: Tx, member: Member, app: { id: string; name: string }, version: number, s: Snapshot) {
  const { rows } = await tx.query<{ id: string }>(
    `insert into public.submissions (app_id, version, source_type, source_label, commit_sha, source_sha256, source_bytes, submitted_by)
     values ($1, $2, $3, $4, $5, $6, $7, $8) returning id`,
    [app.id, version, s.type, s.label, s.commitSha, s.sha256, s.bytes.byteLength, member.userId],
  );
  await tx.query("insert into public.submission_archives (submission_id, archive) values ($1, $2)", [rows[0].id, Buffer.from(s.bytes)]);
  await audit(tx, member, "source.submitted", app, { version, source: s.label, commit: s.commitSha, sha256: s.sha256 });
  return rows[0].id;
}

export async function registerApp(member: Member, app: { name: string; description: string; dataLevel: DataLevel }, input: SourceInput): Promise<string> {
  const snapshot = await takeSnapshot(input);
  const { appId, submissionId } = await transaction(async (tx) => {
    const { rows } = await tx.query<{ id: string }>(
      "insert into public.apps (owner_id, name, description, data_level) values ($1, $2, $3, $4) returning id",
      [member.userId, app.name, app.description, app.dataLevel],
    );
    const created = { id: rows[0].id, name: app.name };
    await audit(tx, member, "app.registered", created, { dataLevel: app.dataLevel });
    return { appId: created.id, submissionId: await storeSubmission(tx, member, created, 1, snapshot) };
  });
  await reviewSubmission(submissionId);
  return appId;
}

export async function submitVersion(member: Member, appId: string, input: SourceInput): Promise<void> {
  const snapshot = await takeSnapshot(input);
  const submissionId = await transaction(async (tx) => {
    const app = (await tx.query("select id, name, owner_id from public.apps where id = $1 for update", [appId])).rows[0];
    if (!app || app.owner_id !== member.userId) throw new WorkflowError("notOwner");
    const last = (await tx.query("select version, source_sha256 from public.submissions where app_id = $1 order by version desc limit 1", [appId])).rows[0];
    if (last.source_sha256 === snapshot.sha256) throw new WorkflowError("sameSource", { version: last.version });
    await tx.query("update public.apps set status = 'reviewing', updated_at = now() where id = $1", [appId]);
    return storeSubmission(tx, member, app, last.version + 1, snapshot);
  });
  await reviewSubmission(submissionId);
}

/** Runs again a review that stopped before it was stored, or whose AI step failed. Operators may do this too. */
export async function retryReview(member: Member, appId: string): Promise<void> {
  const submissionId = await transaction(async (tx) => {
    const { rows } = await tx.query(
      `select s.id, s.version, a.id as app_id, a.name, a.owner_id, a.status, a.updated_at < now() - interval '2 minutes' as stale,
              (select r.ai_status from public.reviews r where r.submission_id = s.id order by r.created_at desc limit 1) = 'failed' as ai_failed
         from public.apps a join public.submissions s on s.app_id = a.id
        where a.id = $1 order by s.version desc limit 1 for update of a`,
      [appId],
    );
    if (!rows[0] || (rows[0].owner_id !== member.userId && member.role === "developer")) throw new WorkflowError("cannotRerun");
    const unfinished = ["reviewing", "review_failed"].includes(rows[0].status) || (rows[0].status === "awaiting_approval" && rows[0].ai_failed);
    if (!unfinished) throw new WorkflowError("alreadyReviewed");
    if (rows[0].status === "reviewing" && !rows[0].stale) throw new WorkflowError("reviewRunning");
    await tx.query("update public.apps set status = 'reviewing', updated_at = now() where id = $1", [appId]);
    await audit(tx, member, "review.restarted", { id: appId, name: rows[0].name }, { version: rows[0].version });
    return rows[0].id as string;
  });
  await reviewSubmission(submissionId);
}

/**
 * Reads the stored bytes rather than the upload, so what is reviewed is what is kept.
 * This runs inside the request today. It takes only a submission ID, so a Step Functions
 * worker can call it later without changes to the rest.
 */
async function reviewSubmission(submissionId: string): Promise<void> {
  const job = await transaction(async (tx) => {
    const { rows } = await tx.query(
      `select s.version, s.source_sha256, x.archive, a.id, a.name, a.description, a.data_level
         from public.submissions s join public.submission_archives x on x.submission_id = s.id join public.apps a on a.id = s.app_id
        where s.id = $1`,
      [submissionId],
    );
    return rows[0];
  });

  const trace = await openTrace(async () => createTraceSink(await getPool()), { kind: "review", appId: job.id, submissionId }, { version: job.version });

  let report: ReviewReport;
  try {
    const tree = await trace.step("read_source", (note) => {
      const read = readArchive(new Uint8Array(job.archive));
      note({ files_read: read.files.length, files_skipped: read.skipped.length });
      return read;
    });
    report = await runReview(tree, { name: job.name, description: job.description, dataLevel: job.data_level }, chooseReviewer(submissionId), trace);
  } catch (error) {
    console.error("Review failed", submissionId, error);
    await transaction(async (tx) => {
      if (!(await lockIfPending(tx, job.id, submissionId))) return;
      await tx.query("update public.apps set status = 'review_failed', updated_at = now() where id = $1", [job.id]);
      await audit(tx, null, "review.failed", job, { version: job.version });
    });
    await trace.end("error", error);
    return;
  }

  try {
    await trace.step("save_result", () =>
      transaction(async (tx) => {
        if (!(await lockIfPending(tx, job.id, submissionId))) return; // a newer version or another run got there first
        const { rows } = await tx.query<{ id: string }>(
          `insert into public.reviews (submission_id, risk_score, risk_band, files_reviewed, files_skipped, engine_version, ai_mode, ai_status, ai_model, ai_summary, ai_summary_localized)
           values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) returning id`,
          [submissionId, report.score, report.band, report.filesReviewed, report.filesSkipped, report.engineVersion, report.ai.mode, report.ai.status, report.ai.model, report.ai.summary,
            report.ai.summaryLocalized ? JSON.stringify(report.ai.summaryLocalized) : null],
        );
        await tx.query(
          `insert into public.findings (review_id, source, rule_id, severity, title, detail, file_path, line, evidence, suggestion, points, localized, fix)
           select $1, f.source, f."ruleId", f.severity, f.title, f.detail, f."filePath", f.line, f.evidence, f.suggestion, f.points, f.localized, f.fix
             from jsonb_to_recordset($2::jsonb) as f(source text, "ruleId" text, severity text, title text, detail text, "filePath" text, line int, evidence text, suggestion text, points int, localized jsonb, fix jsonb)`,
          [rows[0].id, JSON.stringify(report.findings)],
        );
        await tx.query("update public.apps set status = 'awaiting_approval', updated_at = now() where id = $1", [job.id]);
        await audit(tx, null, "review.completed", job, {
          version: job.version, score: report.score, band: report.band, findings: report.findings.length, engine: report.engineVersion, ai: `${report.ai.mode}/${report.ai.status}`, sha256: job.source_sha256,
        });
      }),
    );
  } catch (error) {
    await trace.end("error", error);
    throw error;
  }
  await trace.end("ok", undefined, { score: report.score, findings: report.findings.length, ai_mode: report.ai.mode, ai_status: report.ai.status });
}

async function lockIfPending(tx: Tx, appId: string, submissionId: string): Promise<boolean> {
  const { rows } = await tx.query("select status from public.apps where id = $1 for update", [appId]);
  const latest = await tx.query("select id from public.submissions where app_id = $1 order by version desc limit 1", [appId]);
  return ["reviewing", "review_failed"].includes(rows[0].status) && latest.rows[0].id === submissionId;
}

export async function decide(member: Member, reviewId: string, input: { outcome: "approved" | "rejected"; reason: string; acceptRisk: boolean }): Promise<string> {
  return transaction(async (tx) => {
    const { rows } = await tx.query(
      `select a.id, a.name, a.owner_id, a.status, s.version, s.source_sha256, r.risk_score,
              (select array_agg(f.severity) from public.findings f where f.review_id = r.id) as severities,
              r.id = (select r2.id from public.reviews r2 join public.submissions s2 on s2.id = r2.submission_id
                       where s2.app_id = a.id order by s2.version desc, r2.created_at desc limit 1) as is_latest
         from public.reviews r join public.submissions s on s.id = r.submission_id join public.apps a on a.id = s.app_id
        where r.id = $1 for update of a`,
      [reviewId],
    );
    const row = rows[0];
    if (!row) throw new WorkflowError("reviewNotFound");
    const check = checkDecision({
      ...input, reviewer: member, ownerId: row.owner_id, appStatus: row.status, isLatestReview: row.is_latest, severities: (row.severities ?? []) as Severity[],
    });
    if (!check.ok) throw new WorkflowError(check.reason);
    const reason = input.reason.trim();
    await tx.query(
      "insert into public.decisions (review_id, outcome, is_exception, reason, source_sha256, decided_by) values ($1, $2, $3, $4, $5, $6)",
      [reviewId, input.outcome, check.isException, reason, row.source_sha256, member.userId],
    );
    await tx.query("update public.apps set status = $2, updated_at = now() where id = $1", [row.id, input.outcome]);
    await audit(tx, member, `decision.${input.outcome}`, row, {
      version: row.version, score: row.risk_score, exception: check.isException, reason, sha256: row.source_sha256,
    });
    return row.id as string;
  });
}

/** Null when every audit entry still matches its hash; otherwise the first entry that does not. */
export async function firstBrokenAuditEntry(): Promise<number | null> {
  return transaction(async (tx) => {
    const { rows } = await tx.query("select private.verify_audit_chain() as seq");
    return rows[0].seq === null ? null : Number(rows[0].seq);
  });
}

export const userText = (error: unknown): UserText | null => (error instanceof UserError ? error.text : null);
