import type { UserText } from "../i18n/text";

export const ACTIVE_STATUSES = ["queued", "preparing", "securing", "uploading", "building", "verifying"] as const;
export type ActiveStatus = (typeof ACTIVE_STATUSES)[number];
export type DeploymentStatus = ActiveStatus | "succeeded" | "failed";

/** A deployment with everything needed to check, again, that it was approved. */
export interface DeploymentJob {
  id: string;
  appId: string;
  appName: string;
  version: number;
  status: DeploymentStatus;
  mode: "amplify" | "simulated";
  /** The hash recorded when the deployment was requested. */
  sourceSha256: string;
  decision: { outcome: string; sourceSha256: string; isLatest: boolean };
  archive: Uint8Array;
  amplifyDeploymentId: string | null;
}

export interface JobUpdate {
  status?: DeploymentStatus;
  amplifyApp?: string;
  amplifyDeploymentId?: string;
}

export interface JobStore {
  /** Takes the job for this run. Null when it is finished or another run holds it. */
  claim(id: string, leaseSeconds: number): Promise<DeploymentJob | null>;
  update(id: string, change: JobUpdate): Promise<void>;
  /** Lets another run continue a job that is still building. */
  release(id: string): Promise<void>;
  finish(job: DeploymentJob, result: { status: "succeeded"; url: string } | { status: "failed"; error: UserText }): Promise<void>;
}

export type GateState = "absent" | "pending" | "on" | "failed";

/** The few things the deployer does on Amplify. The real one is aws.ts. */
export interface AmplifyPort {
  ensureApp(name: string, appId: string): Promise<void>;
  /** Sets who can sign in, when that is not set yet. True once it is in force. */
  signInReady(name: string): Promise<boolean>;
  /** The address of the newest deployment that succeeded, or null when nothing was ever deployed. */
  publishedUrl(name: string, environment: string): Promise<string | null>;
  /** Access control covering every deployment. Anything narrower counts as failed. */
  gateState(name: string, environment: string): Promise<GateState>;
  enableGate(name: string, environment: string): Promise<void>;
  upload(bytes: Uint8Array, sha256: string): Promise<string>;
  startDeployment(name: string, environment: string, uploadId: string, description: string, type: "SOURCE_CODE" | "PREBUILT_ARTIFACT"): Promise<string>;
  deployment(name: string, environment: string, id: string): Promise<{ state: "running" | "succeeded" | "failed"; url: string | null; reason: string | null }>;
  /** Opens the site with no sign-in and says whether it asked for one. */
  asksForSignIn(url: string): Promise<boolean>;
}
