import { describe, expect, it, vi } from "vitest";
import { agentGateway } from "../lib/platform";
import { fetchRepo, parseRepoUrl } from "../lib/review/github";
import { checkDecision, type DecisionRequest } from "../lib/review/policy";
import { MAX_ARCHIVE_BYTES } from "../lib/review/source";

const request: DecisionRequest = {
  outcome: "approved",
  reason: "Reviewed, nothing open",
  acceptRisk: false,
  reviewer: { userId: "rev", role: "reviewer" },
  ownerId: "dev",
  appStatus: "awaiting_approval",
  isLatestReview: true,
  severities: ["medium"],
};

describe("decisions", () => {
  it("lets a reviewer approve a version without critical findings", () => {
    expect(checkDecision(request)).toEqual({ ok: true, isException: false });
  });

  it.each<[string, Partial<DecisionRequest>]>([
    ["a developer", { reviewer: { userId: "x", role: "developer" } }],
    ["an operator", { reviewer: { userId: "x", role: "operator" } }],
    ["the app's own owner", { ownerId: "rev" }],
    ["an outdated review", { isLatestReview: false }],
    ["an app that is already decided", { appStatus: "approved" }],
    ["a missing reason", { reason: "   ok     " }],
    ["critical findings without accepting the risk", { severities: ["critical"] }],
  ])("refuses %s", (_, change) => {
    expect(checkDecision({ ...request, ...change }).ok).toBe(false);
  });

  it("records an accepted critical finding as an exception, and lets it be rejected freely", () => {
    expect(checkDecision({ ...request, severities: ["critical"], acceptRisk: true })).toEqual({ ok: true, isException: true });
    expect(checkDecision({ ...request, severities: ["critical"], outcome: "rejected" })).toEqual({ ok: true, isException: false });
  });
});

describe("repository URLs", () => {
  it("reads owner, repository and branch", () => {
    expect(parseRepoUrl("https://github.com/acme/tool.git")).toEqual({ owner: "acme", repo: "tool", ref: "HEAD" });
    expect(parseRepoUrl("https://github.com/acme/tool/tree/feature/x")).toEqual({ owner: "acme", repo: "tool", ref: "feature/x" });
  });

  it.each([
    "http://github.com/a/b", "https://github.com.evil.com/a/b", "https://169.254.169.254/latest/meta-data", "https://user@github.com/a/b",
    "https://github.com:8443/a/b", "https://github.com/a/..", "https://github.com/a/%2e%2e", "https://github.com/a/b/tree/..%2f..%2fx", "https://github.com/a", "file:///etc/passwd", "nope",
  ])("refuses %s", (url) => {
    expect(() => parseRepoUrl(url)).toThrow();
  });

  it("downloads the resolved commit and stops at the size limit", async () => {
    const sha = "a".repeat(40);
    const get = vi.fn<typeof fetch>(async (url) =>
      String(url).includes("api.github.com") ? Response.json({ sha }) : new Response(new Uint8Array(MAX_ARCHIVE_BYTES + 1)),
    );
    await expect(fetchRepo({ owner: "a", repo: "b", ref: "HEAD" }, get)).rejects.toThrow("larger than");
    expect(get.mock.calls[1][0]).toBe(`https://codeload.github.com/a/b/zip/${sha}`);
  });
});

describe("stubs", () => {
  it("refuse to act instead of faking a result", async () => {
    expect(agentGateway.connected).toBe(false);
    await expect(agentGateway.authorize({ appId: "", agentId: "", tool: "", dataLevel: "" })).rejects.toThrow("stub");
  });
});
