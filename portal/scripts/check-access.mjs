// Calls the Data API directly as each demo account, on the LOCAL stack, the way a curious
// employee could. Fails if row level security lets anything through. Reads only, apart from
// writes that must be refused.
import { readFileSync } from "node:fs";
import { createClient } from "@aws-amplifygen3/backend-client-js";

const url = JSON.parse(readFileSync("amplify.local.json", "utf8")).local.endpoint;
if (!["localhost", "127.0.0.1"].includes(new URL(url).hostname)) throw new Error("Local stack only");
const accounts = Object.fromEntries(
  readFileSync(".secrets/demo-accounts.txt", "utf8").trim().split("\n").map((l) => l.split("\t")).map(([role, email, password]) => [role, { email, password }]),
);
const userIds = {};
let failed = 0;
const check = (name, ok) => {
  console.log(ok ? "ok  " : "FAIL", name);
  if (!ok) failed++;
};
const signIn = async (role) => {
  const client = createClient(url, "hpk_v1.local");
  const { data, error } = await client.auth.signIn.email(accounts[role]);
  if (error) throw new Error(`${role}: ${error.code}`);
  userIds[role] = data.user.id;
  return client;
};

const anon = createClient(url, "hpk_v1.local");
const developer = await signIn("developer");
const reviewer = await signIn("reviewer");
const operator = await signIn("operator");

for (const table of ["members", "apps", "submissions", "reviews", "findings", "decisions", "audit_log", "submission_archives", "deployments", "traces", "spans", "ai_calls"]) {
  check(`signed out: cannot read ${table}`, Boolean((await anon.from(table).select("*").limit(1)).error));
}
check("developer: audit log is empty", (await developer.from("audit_log").select("seq")).data?.length === 0);
for (const [role, client] of [["developer", developer], ["reviewer", reviewer], ["operator", operator]]) {
  check(`${role}: cannot read stored source`, Boolean((await client.from("submission_archives").select("submission_id")).error));
  check(`${role}: cannot read or write the AI cost records`, Boolean((await client.from("ai_calls").select("id")).error) && Boolean((await client.from("ai_calls").delete().neq("model", "")).error));
  const { data: apps } = await client.from("apps").select("id, status");
  check(`${role}: can read the catalog`, Array.isArray(apps));
  check(`${role}: cannot approve an app directly`, Boolean((await client.from("apps").update({ status: "approved" }).neq("status", "x")).error));
  check(`${role}: cannot change a score`, Boolean((await client.from("reviews").update({ risk_score: 0 }).gte("risk_score", 0)).error));
  check(`${role}: cannot write to the audit log`, Boolean((await client.from("audit_log").insert({ actor_name: "x", action: "x" })).error));
  check(`${role}: cannot start a deployment directly`, Boolean((await client.from("deployments").insert({ mode: "amplify" })).error));
  check(`${role}: cannot change a live address`, Boolean((await client.from("apps").update({ live_url: "https://example.com" }).neq("status", "x")).error));
  check(`${role}: cannot give themselves a role`, Boolean((await client.from("members").update({ role: "reviewer" }).neq("role", "x")).error));
}
for (const [role, client] of [["developer", developer], ["reviewer", reviewer], ["operator", operator]]) {
  check(`${role}: cannot write traces`, Boolean((await client.from("traces").update({ status: "ok" }).neq("status", "x")).error) && Boolean((await client.from("spans").delete().neq("id", "x")).error));
}
// The operator sees that work happened, and nothing of what was submitted or found.
const own = new Set((await operator.from("apps").select("id").eq("owner_id", userIds.operator)).data.map((a) => a.id));
check("operator: audit log is empty", (await operator.from("audit_log").select("seq")).data?.length === 0);
check("operator: sees submissions of own apps only", (await operator.from("submissions").select("app_id")).data?.every((s) => own.has(s.app_id)));
if (own.size === 0) {
  for (const table of ["reviews", "findings", "decisions"]) check(`operator: sees no ${table}`, (await operator.from(table).select("id")).data?.length === 0);
}
const count = async (client, table) => (await client.from(table).select("*", { count: "exact", head: true })).count;
for (const table of ["traces", "deployments"]) check(`operator: sees every row of ${table} that a reviewer sees`, (await count(operator, table)) === (await count(reviewer, table)));
check("there are traces to check", (await count(operator, "traces")) > 0);
const developers = new Set((await developer.from("apps").select("id").eq("owner_id", userIds.developer)).data.map((a) => a.id));
check("developer: sees traces of own apps only", (await developer.from("traces").select("app_id")).data?.every((t) => developers.has(t.app_id)));
const signUp = await anon.auth.signUp.email({ email: "stranger@example.com", password: "not-a-real-account-1", name: "Stranger" });
check("public sign-up is off", Boolean(signUp.error));
process.exitCode = failed ? 1 : 0;
