import type pg from "pg";
import { englishError, type UserText } from "../i18n/text";
import type { DeploymentJob, JobStore } from "./types";

/** Audit entries and the change they describe are written in one transaction. */
export function createJobStore(pool: pg.Pool): JobStore {
  return {
    async claim(id, leaseSeconds) {
      const claimed = await pool.query(
        `update public.deployments set lease_until = now() + make_interval(secs => $2), updated_at = now()
          where id = $1 and finished_at is null and (lease_until is null or lease_until < now()) returning id`,
        [id, leaseSeconds],
      );
      if (claimed.rowCount === 0) return null;
      const { rows } = await pool.query(
        `select d.*, a.name as app_name, s.version, x.archive, c.outcome, c.source_sha256 as approved_sha256,
                s.version = (select max(s2.version) from public.submissions s2 where s2.app_id = a.id) as is_latest
           from public.deployments d
           join public.decisions c on c.id = d.decision_id
           join public.reviews r on r.id = c.review_id
           join public.submissions s on s.id = r.submission_id and s.app_id = d.app_id
           join public.submission_archives x on x.submission_id = s.id
           join public.apps a on a.id = d.app_id
          where d.id = $1`,
        [id],
      );
      const row = rows[0];
      return {
        id, appId: row.app_id, appName: row.app_name, version: row.version, status: row.status, mode: row.mode, sourceSha256: row.source_sha256,
        decision: { outcome: row.outcome, sourceSha256: row.approved_sha256, isLatest: row.is_latest },
        archive: new Uint8Array(row.archive), amplifyDeploymentId: row.amplify_deployment_id,
      } satisfies DeploymentJob;
    },

    async update(id, change) {
      await pool.query(
        `update public.deployments set status = coalesce($2, status), amplify_app = coalesce($3, amplify_app),
                amplify_deployment_id = coalesce($4, amplify_deployment_id), updated_at = now() where id = $1 and finished_at is null`,
        [id, change.status ?? null, change.amplifyApp ?? null, change.amplifyDeploymentId ?? null],
      );
    },

    async release(id) {
      await pool.query("update public.deployments set lease_until = null, updated_at = now() where id = $1 and finished_at is null", [id]);
    },

    async finish(job, result) {
      const url = result.status === "succeeded" && job.mode === "amplify" ? result.url : null;
      const text = result.status === "failed" ? shorten(result.error) : null;
      const error = text && englishError(text);
      const client = await pool.connect();
      try {
        await client.query("begin");
        const done = await client.query(
          `update public.deployments set status = $2, url = $3, error = $4, error_localized = $5, finished_at = now(), updated_at = now(), lease_until = null
            where id = $1 and finished_at is null`,
          [job.id, result.status, url, error, text && JSON.stringify(text)],
        );
        if (done.rowCount) {
          if (url) await client.query("update public.apps set live_url = $2, live_version = $3 where id = $1", [job.appId, url, job.version]);
          await client.query("insert into public.audit_log (actor_name, action, app_id, app_name, details) values ('Vibe Gate', $1, $2, $3, $4)", [
            `deployment.${result.status}`, job.appId, job.appName,
            JSON.stringify({ version: job.version, mode: job.mode, url, error, errorText: text, sha256: job.sourceSha256 }),
          ]);
        }
        await client.query("commit");
        client.release();
      } catch (e) {
        client.release(true); // closing the connection rolls the transaction back
        throw e;
      }
    },
  };
}

/** The reason comes from Amplify for a failed build, so its length is not ours to trust. */
const shorten = (text: UserText): UserText => ({
  ...text,
  values: text.values && Object.fromEntries(Object.entries(text.values).map(([name, value]) => [name, typeof value === "string" ? value.slice(0, 800) : value])),
});
