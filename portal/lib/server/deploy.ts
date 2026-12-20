import "server-only";
import { InvokeCommand, LambdaClient } from "@aws-sdk/client-lambda";
import { after } from "next/server";
import type { UserText } from "../i18n/text";
import { createTraceSink } from "../trace/trace";
import { deployBlocker } from "../deploy/preflight";
import { runDeployment } from "../deploy/runner";
import { createSimulatedPort } from "../deploy/simulator";
import { createJobStore } from "../deploy/store";
import { getPool, transaction } from "./db";
import type { Member } from "./session";
import { audit, WorkflowError } from "./workflow";

/**
 * "amplify" hands the job to the deployer Lambda, "simulated" runs it here against a stand-in
 * that creates nothing, and null means deploying is not set up. The portal itself has no
 * permission to create or change an Amplify app.
 */
export function deployMode(): "amplify" | "simulated" | null {
  if (process.env.DEPLOYER_FUNCTION) return "amplify";
  return process.env.DEPLOYER === "simulated" ? "simulated" : null;
}

/** A run that has not reported for this long has stopped, and another may continue the job. */
const STALE_AFTER_MS = 2 * 60_000;

export function isStale(d: { updated_at: string; lease_until?: string | null }): boolean {
  return Date.now() - Date.parse(d.updated_at) > STALE_AFTER_MS && (!d.lease_until || Date.parse(d.lease_until) < Date.now());
}

/** Why the latest approved version cannot be deployed. The caller has checked who is asking. */
export async function approvedBlocker(submissionId: string): Promise<UserText | null> {
  return transaction(async (tx) => {
    const { rows } = await tx.query("select archive from public.submission_archives where submission_id = $1", [submissionId]);
    return rows[0] ? deployBlocker(new Uint8Array(rows[0].archive)) : { key: "sourceMissing" };
  });
}

async function start(deploymentId: string, mode: "amplify" | "simulated"): Promise<void> {
  if (mode === "simulated") {
    after(async () => runDeployment(deploymentId, createJobStore(await getPool()), createSimulatedPort(), { deadline: Date.now() + 5 * 60_000, traces: createTraceSink(await getPool()) }));
    return;
  }
  await new LambdaClient({}).send(
    new InvokeCommand({ FunctionName: process.env.DEPLOYER_FUNCTION, InvocationType: "Event", Payload: Buffer.from(JSON.stringify({ deploymentId })) }),
  );
}

export async function requestDeployment(member: Member, appId: string): Promise<void> {
  const mode = deployMode();
  if (!mode) throw new WorkflowError("deployOff");
  const deploymentId = await transaction(async (tx) => {
    const app = (await tx.query("select id, name, owner_id, status from public.apps where id = $1 for update", [appId])).rows[0];
    if (!app || (app.owner_id !== member.userId && member.role !== "reviewer")) throw new WorkflowError("deployNotAllowed");
    if (app.status !== "approved") throw new WorkflowError("deployNotApproved");
    const { rows } = await tx.query(
      `select d.id, d.source_sha256, s.version, x.archive
         from public.submissions s
         join public.reviews r on r.submission_id = s.id
         join public.decisions d on d.review_id = r.id and d.outcome = 'approved'
         join public.submission_archives x on x.submission_id = s.id
        where s.app_id = $1 and s.version = (select max(version) from public.submissions where app_id = $1)`,
      [appId],
    );
    const approved = rows[0];
    if (!approved) throw new WorkflowError("deployNotApproved");
    const running = await tx.query("select 1 from public.deployments where app_id = $1 and finished_at is null", [appId]);
    if (running.rowCount) throw new WorkflowError("deployRunning");
    const blocker = deployBlocker(new Uint8Array(approved.archive));
    if (blocker) throw new WorkflowError(blocker.key, blocker.values);

    const created = await tx.query<{ id: string }>(
      "insert into public.deployments (app_id, decision_id, source_sha256, mode, requested_by) values ($1, $2, $3, $4, $5) returning id",
      [appId, approved.id, approved.source_sha256, mode, member.userId],
    );
    await audit(tx, member, "deployment.requested", app, { version: approved.version, mode, sha256: approved.source_sha256 });
    return created.rows[0].id;
  });
  try {
    await start(deploymentId, mode);
  } catch (error) {
    console.error("The deployer could not be started", deploymentId, error);
    throw new WorkflowError("deployNotStarted");
  }
}

/** Continues a deployment whose run ended early. Operators may do this too: it deploys nothing new. The deployer picks up from the stored step. */
export async function continueDeployment(member: Member, appId: string): Promise<void> {
  const job = await transaction(async (tx) => {
    const { rows } = await tx.query(
      `select d.id, d.mode, a.owner_id, a.name,
              (d.lease_until is null or d.lease_until < now()) and d.updated_at < now() - make_interval(secs => $2) as stale
         from public.deployments d join public.apps a on a.id = d.app_id where d.app_id = $1 and d.finished_at is null`,
      [appId, STALE_AFTER_MS / 1000],
    );
    const found = rows[0];
    if (!found || (found.owner_id !== member.userId && member.role === "developer")) throw new WorkflowError("deployNothing");
    if (!found.stale) throw new WorkflowError("deployStillRunning");
    if (found.mode !== deployMode()) throw new WorkflowError("deployerGone");
    // Counts as a sign of life, so the page shows it running and a second click is refused.
    await tx.query("update public.deployments set updated_at = now() where id = $1", [found.id]);
    await audit(tx, member, "deployment.continued", { id: appId, name: found.name }, { mode: found.mode });
    return found;
  });
  await start(job.id, job.mode);
}
