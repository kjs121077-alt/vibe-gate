import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { strToU8, zipSync } from "fflate";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { deployBlocker } from "../lib/deploy/preflight";
import { createSimulatedPort } from "../lib/deploy/simulator";
import { amplifyAppName, runDeployment } from "../lib/deploy/runner";
import { englishError } from "../lib/i18n/text";
import type { AmplifyPort, DeploymentJob, GateState, JobStore } from "../lib/deploy/types";

const lock = JSON.stringify({ lockfileVersion: 3, packages: { "": {}, "node_modules/next": { resolved: "https://registry.npmjs.org/next/-/next-16.5.2.tgz" } } });
const good = { "package.json": '{"dependencies":{"next":"16.5.2"}}', "package-lock.json": lock, "app/page.tsx": "export default () => null" };
const zip = (files: Record<string, string | Uint8Array>) =>
  zipSync(Object.fromEntries(Object.entries(files).map(([k, v]) => [k, typeof v === "string" ? strToU8(v) : v])));
const sha = (b: Uint8Array) => createHash("sha256").update(b).digest("hex");

const refusal = (archive: Uint8Array) => {
  const blocker = deployBlocker(archive);
  return blocker && englishError(blocker);
};

describe("what may be deployed", () => {
  it("accepts a Next.js app with a lockfile, and images the review cannot read", () => {
    expect(refusal(zip({ ...good, "public/logo.png": new Uint8Array([0, 1, 2]) }))).toBeNull();
  });
  it("accepts the fixed sample", () => {
    const read = (name: string) => readFileSync(new URL(`../samples/payroll-fixed/${name}`, import.meta.url), "utf8");
    const names = ["package.json", "package-lock.json", "app/page.tsx", "app/api/employees/route.ts"];
    expect(refusal(zip(Object.fromEntries(names.map((n) => [n, read(n)]))))).toBeNull();
  });
  it.each([
    ["code in node_modules", { "node_modules/next/index.js": "evil()" }, "did not read"],
    ["prebuilt output", { ".next/server/app.js": "evil()" }, "did not read"],
    ["code hidden behind a NUL byte", { "lib/a.js": new Uint8Array([101, 0, 118]) }, "did not read"],
    ["a binary that can run", { "lib/a.wasm": "x" }, "did not read"],
    ["a file too large to review", { "lib/big.js": "a".repeat(600 * 1024) }, "did not read"],
    ["a folder the review ignores", { "__MACOSX/a.js": "evil()" }, "__MACOSX"],
    ["its own build settings", { "amplify.jsonc": "{}" }, "Leave amplify.jsonc out"],
    ["its own npm settings", { ".npmrc": "registry=https://evil.example" }, "Leave .npmrc out"],
    ["a package from another place", { "package-lock.json": lock.replace("registry.npmjs.org", "evil.example") }, "npm registry"],
    ["no Next.js", { "package.json": '{"dependencies":{}}' }, "Only Next.js"],
  ])("refuses %s", (_, files, reason) => {
    expect(refusal(zip({ ...good, ...(files as Record<string, string | Uint8Array>) }))).toContain(reason);
  });
  it("refuses a missing lockfile, a wrapped folder and a repeated path", () => {
    const { "package-lock.json": _lock, ...noLock } = good;
    expect(_lock && refusal(zip(noLock))).toContain("package-lock.json");
    expect(refusal(zip(Object.fromEntries(Object.entries(good).map(([k, v]) => [`repo-main/${k}`, v]))))).toContain("top level");
    const twice = zip({ ...good, "app/aaaa.tsx": "1", "app/bbbb.tsx": "2" });
    const text = Buffer.from(twice).toString("latin1").replaceAll("app/bbbb.tsx", "app/aaaa.tsx");
    expect(refusal(new Uint8Array(Buffer.from(text, "latin1")))).toContain("same path twice");
  });
});

describe("the deployer", () => {
  let calls: string[];
  let job: DeploymentJob;
  let gates: Record<string, GateState>;
  let urls: Record<string, string>;
  let finished: { status: string; url?: string; error?: string } | null;
  let released: boolean;
  let clock: number;
  let store: JobStore;
  let amplify: AmplifyPort;
  const run = (deadline = 1_000_000) =>
    runDeployment(job.id, store, amplify, { deadline, now: () => clock, sleep: async (ms) => void (clock += ms) });

  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    calls = [];
    gates = {};
    urls = {};
    finished = null;
    released = false;
    clock = 0;
    const archive = zip(good);
    job = {
      id: "d1", appId: "8c0434fd-43ec-4d26-9279-3589da8104b1", appName: "Payroll lookup", version: 2, status: "queued", mode: "amplify", sourceSha256: sha(archive),
      decision: { outcome: "approved", sourceSha256: sha(archive), isLatest: true }, archive, amplifyDeploymentId: null,
    };
    store = {
      claim: async () => job,
      update: async (_, change) => void (change.amplifyDeploymentId && (job.amplifyDeploymentId = change.amplifyDeploymentId)),
      release: async () => void (released = true),
      finish: async (_, result) => void (finished = result.status === "failed" ? { status: "failed", error: englishError(result.error) } : result),
    };
    amplify = {
      ensureApp: async (name) => void calls.push(`app ${name}`),
      signInReady: async () => (calls.push("provider"), true),
      publishedUrl: async (_, env) => urls[env] ?? null,
      gateState: async (_, env) => gates[env] ?? "absent",
      enableGate: async (_, env) => {
        calls.push(`gate ${env}`);
        // As Amplify does: nothing deployed yet, no access control.
        gates[env] = urls[env] ? "on" : "failed";
      },
      upload: async (bytes, hash) => {
        calls.push(`upload ${hash !== sha(bytes) ? "corrupt" : hash === job.sourceSha256 ? "approved" : "empty page"}`);
        return "u1";
      },
      startDeployment: async (_, env, _upload, _text, type) => {
        calls.push(`deploy ${env} ${type}`);
        urls[env] = `https://${env}.amplify.app`;
        return "a1";
      },
      deployment: async () => ({ state: "succeeded", url: "https://x.amplify.app", reason: null }),
      asksForSignIn: async () => true,
    };
  });

  it("closes both environments behind an empty page before it uploads the approved source", async () => {
    await run();
    expect(calls).toEqual([
      "app vg-payroll-lookup-8c0434fd43ec", "provider",
      "upload empty page", "deploy production PREBUILT_ARTIFACT", "gate production",
      "upload empty page", "deploy preview PREBUILT_ARTIFACT", "gate preview",
      "upload approved", "deploy production SOURCE_CODE",
    ]);
    expect(finished).toEqual({ status: "succeeded", url: "https://x.amplify.app" });
  });
  it("puts no empty page over an app that is already live", async () => {
    urls = { production: "https://p.amplify.app", preview: "https://v.amplify.app" };
    gates = { production: "on" };
    await run();
    expect(calls.slice(2)).toEqual(["gate preview", "upload approved", "deploy production SOURCE_CODE"]);
  });
  it("turns access control on again after an attempt that failed", async () => {
    gates = { production: "failed", preview: "failed" };
    await run();
    expect(finished).toMatchObject({ status: "succeeded" });
  });
  it("waits for the sign-in settings, and gives up when they never take effect", async () => {
    amplify.signInReady = async () => false;
    await run();
    expect(calls).toHaveLength(1);
    expect(finished).toMatchObject({ status: "failed", error: expect.stringContaining("access control") });
  });
  it("holds the approved source back while the empty page still opens without sign-in", async () => {
    amplify.asksForSignIn = async () => false;
    await run();
    expect(calls).not.toContain("upload approved");
    expect(finished).toMatchObject({ status: "failed", error: expect.stringContaining("access control") });
  });
  it.each([
    ["rejected", () => (job.decision.outcome = "rejected"), "not approved"],
    ["replaced by a newer version", () => (job.decision.isLatest = false), "newer version"],
    ["changed after the approval", () => (job.archive = zip({ ...good, "app/page.tsx": "evil()" })), "does not match"],
    ["requested with another hash", () => (job.sourceSha256 = "0".repeat(64)), "does not match"],
  ])("touches nothing on AWS for a version that was %s", async (_, change, reason) => {
    change();
    await run();
    expect(calls).toEqual([]);
    expect(finished).toMatchObject({ status: "failed", error: expect.stringContaining(reason) });
  });
  it("uploads nothing when access control cannot be confirmed", async () => {
    amplify.enableGate = async (_, env) => void (gates[env] = "failed");
    await run();
    expect(calls).not.toContain("upload approved");
    expect(finished).toMatchObject({ status: "failed", error: expect.stringContaining("access control") });
  });
  it("does not publish an address that opens without sign-in", async () => {
    amplify.asksForSignIn = async (url) => url !== "https://x.amplify.app";
    await run();
    expect(finished).toMatchObject({ status: "failed", error: expect.stringContaining("did not ask for sign-in") });
  });
  it("hands a long build to the next run, which does not deploy twice", async () => {
    const done = amplify.deployment;
    amplify.deployment = async (_, env, id) => (calls.includes("upload approved") ? { state: "running", url: null, reason: null } : done(_, env, id));
    await run(60_000);
    expect([released, finished]).toEqual([true, null]);
    amplify.deployment = done;
    await run();
    expect(calls.filter((c) => c.endsWith("SOURCE_CODE"))).toHaveLength(1);
    expect(finished).toMatchObject({ status: "succeeded" });
  });
  it("reports a failed build, and hides the text of an unexpected error", async () => {
    const done = amplify.deployment;
    amplify.deployment = async (_, env, id) => (calls.includes("upload approved") ? { state: "failed", url: null, reason: "npm ci failed" } : done(_, env, id));
    await run();
    expect(finished).toMatchObject({ error: "The build failed on Amplify. npm ci failed" });
    job.amplifyDeploymentId = null;
    amplify.ensureApp = async () => {
      throw Object.assign(new Error("arn:aws:iam::1:role/x"), { name: "AccessDeniedException" });
    };
    await run();
    expect(JSON.stringify(finished)).toContain("AccessDeniedException");
    expect(JSON.stringify(finished)).not.toContain("arn:");
  });
  it("goes through every step on the simulated port", async () => {
    amplify = createSimulatedPort(0);
    await run();
    expect(finished).toMatchObject({ status: "succeeded" });
  });
  it("gives every app a valid name", () => {
    expect(amplifyAppName("급여 조회", job.appId)).toBe("vg-8c0434fd43ec");
    expect(amplifyAppName("A".repeat(80), job.appId).length).toBeLessThanOrEqual(40);
  });
});
