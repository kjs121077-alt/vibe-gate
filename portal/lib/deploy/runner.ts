import { createHash } from "node:crypto";
import { strToU8, zipSync } from "fflate";
import { UserError } from "../i18n/text";
import { Interrupted, NO_TRACE, openTrace, type TraceEnd, type TraceSink } from "../trace/trace";
import { deployBlocker } from "./preflight";
import type { AmplifyPort, DeploymentJob, JobStore } from "./types";

/** Every environment Amplify creates is closed, including the one nothing is deployed to. */
const ENVIRONMENTS = ["production", "preview"] as const;
export const TARGET_ENVIRONMENT = "production";

/** An empty page with nothing of the app in it, already built. */
const PLACEHOLDER = zipSync({ "index.html": [strToU8("<!doctype html><title>Not available yet</title><p>Not available yet.</p>"), { mtime: "2026-01-01" }] });
const PLACEHOLDER_SHA256 = createHash("sha256").update(PLACEHOLDER).digest("hex");

/** The deployment was refused or failed, for a reason the owner can read. */
export class DeployError extends UserError {}

class OutOfTime extends Interrupted {}

export interface RunOptions {
  /** Epoch milliseconds after which this run stops and leaves the rest to the next one. */
  deadline: number;
  traces?: TraceSink;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
}

/** `vg-` is the prefix the deployer's IAM role is limited to. */
export function amplifyAppName(appName: string, appId: string): string {
  const slug = appName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 20).replace(/-+$/, "");
  return ["vg", slug, appId.replaceAll("-", "").slice(0, 12)].filter(Boolean).join("-");
}

/** The approval is checked here again, from the database, whatever the caller asked for. */
export function assertApproved(job: DeploymentJob): void {
  if (job.decision.outcome !== "approved") throw new DeployError("versionNotApproved");
  if (!job.decision.isLatest) throw new DeployError("versionOutdated");
  const actual = createHash("sha256").update(job.archive).digest("hex");
  if (actual !== job.decision.sourceSha256 || actual !== job.sourceSha256) {
    throw new DeployError("hashMismatch");
  }
}

/**
 * Deploys one approved version. Safe to run again: it continues from what is stored.
 *
 * Order matters. Amplify sites are public by default, and access control cannot be turned on before
 * something is deployed. So an empty page goes first, and no source is uploaded until access control
 * is on and that page asks for sign-in.
 */
export async function runDeployment(id: string, store: JobStore, amplify: AmplifyPort, options: RunOptions): Promise<void> {
  const now = options.now ?? Date.now;
  const sleep = options.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
  const job = await store.claim(id, Math.max(60, Math.ceil((options.deadline - now()) / 1000)));
  if (!job) return;

  async function until(check: () => Promise<boolean>, everyMs: number): Promise<void> {
    while (!(await check())) {
      if (now() + everyMs >= options.deadline) throw new OutOfTime();
      await sleep(everyMs);
    }
  }

  const name = amplifyAppName(job.appName, job.appId);

  async function signInAsked(url: string, refusal: "gateFailed" | "siteOpen"): Promise<void> {
    // A new address, and a change to access control, take up to a minute to show everywhere.
    const giveUp = now() + 120_000;
    await until(async () => {
      if (await amplify.asksForSignIn(url)) return true;
      if (now() >= giveUp) throw new DeployError(refusal);
      return false;
    }, 5_000);
  }

  async function close(environment: string): Promise<void> {
    const before = await amplify.gateState(name, environment);
    if (before === "absent" || before === "failed") {
      if (!(await amplify.publishedUrl(name, environment))) {
        const uploadId = await amplify.upload(PLACEHOLDER, PLACEHOLDER_SHA256);
        const started = await amplify.startDeployment(name, environment, uploadId, "Vibe Gate empty page", "PREBUILT_ARTIFACT");
        await until(async () => {
          const { state } = await amplify.deployment(name, environment, started);
          if (state === "failed") throw new DeployError("gateFailed");
          return state === "succeeded";
        }, 5_000);
      }
      await amplify.enableGate(name, environment);
    }
    await until(async () => {
      const state = await amplify.gateState(name, environment);
      if (state === "failed" || state === "absent") throw new DeployError("gateFailed");
      return state === "on";
    }, 5_000);
    const url = await amplify.publishedUrl(name, environment);
    if (!url) throw new DeployError("gateFailed");
    await signInAsked(url, "gateFailed");
  }

  const trace = options.traces
    ? await openTrace(() => options.traces!, { kind: "deployment", appId: job.appId, deploymentId: id }, { version: job.version, mode: job.mode })
    : NO_TRACE;
  const end = (status: TraceEnd, error?: unknown) => trace.end(status, error);
  try {
    let deploymentId = job.amplifyDeploymentId;
    if (!deploymentId) {
      await store.update(id, { status: "preparing", amplifyApp: name });
      await trace.step("preparing", async () => {
        assertApproved(job);
        const blocker = deployBlocker(job.archive);
        if (blocker) throw new DeployError(blocker.key, blocker.values);
        await amplify.ensureApp(name, job.appId);
      });

      await store.update(id, { status: "securing" });
      await trace.step("securing", async () => {
        const giveUp = now() + 180_000;
        await until(async () => {
          if (await amplify.signInReady(name)) return true;
          if (now() >= giveUp) throw new DeployError("gateFailed");
          return false;
        }, 5_000);
        for (const environment of ENVIRONMENTS) await close(environment);
      });

      await store.update(id, { status: "uploading" });
      deploymentId = await trace.step("uploading", async (note) => {
        const uploadId = await amplify.upload(job.archive, job.sourceSha256);
        const started = await amplify.startDeployment(name, TARGET_ENVIRONMENT, uploadId, `Vibe Gate version ${job.version}, SHA-256 ${job.sourceSha256.slice(0, 12)}`, "SOURCE_CODE");
        note({ amplify_deployment_id: started });
        return started;
      });
      await store.update(id, { status: "building", amplifyDeploymentId: deploymentId });
    }

    const url = await trace.step("building", async () => {
      let address: string | null = null;
      await until(async () => {
        const current = await amplify.deployment(name, TARGET_ENVIRONMENT, deploymentId);
        if (current.state === "failed") throw new DeployError("buildFailed", { reason: current.reason ?? "" });
        address = current.url;
        return current.state === "succeeded";
      }, 5_000);
      if (!address) throw new DeployError("noAddress");
      return address;
    });

    await store.update(id, { status: "verifying" });
    await trace.step("verifying", () => signInAsked(url, "siteOpen"));
    await store.finish(job, { status: "succeeded", url });
    await end("ok");
  } catch (error) {
    if (error instanceof OutOfTime) {
      await store.release(id);
      return end("interrupted");
    }
    console.error("Deployment failed", id, error);
    const text = error instanceof DeployError ? error.text : { key: "awsCall" as const, values: { name: error instanceof Error ? error.name : "unknown" } };
    await store.finish(job, { status: "failed", error: text });
    await end("error", error);
  }
}
