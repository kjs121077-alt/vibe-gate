// Creates the demo accounts on the LOCAL stack. Refuses any other backend.
// Passwords are random and go to .secrets/demo-accounts.txt, which git ignores. An account that
// exists and is in that file keeps its password.
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createServerAdmin } from "@aws-amplifygen3/auth-js/server";
import { createDatabaseConnector } from "@aws-amplifygen3/db-js";
import pg from "pg";

const backendUrl = JSON.parse(readFileSync("amplify.local.json", "utf8")).local?.endpoint;
if (!backendUrl || !["localhost", "127.0.0.1"].includes(new URL(backendUrl).hostname)) {
  throw new Error("No local stack found. Start it first with: aws amplifygen3 local run");
}

const accounts = [
  { email: "dana.developer@example.com", name: "Dana Kim", role: "developer" },
  { email: "riley.reviewer@example.com", name: "Riley Park", role: "reviewer" },
  { email: "oli.operator@example.com", name: "Oli Choi", role: "operator" },
];
const file = ".secrets/demo-accounts.txt";
const known = new Map(existsSync(file) ? readFileSync(file, "utf8").trim().split("\n").map((l) => l.split("\t")).map(([, email, password]) => [email, password]) : []);
const admin = createServerAdmin({ baseUrl: `${backendUrl}/auth` });
const pool = new pg.Pool(await createDatabaseConnector({ backendUrl }).pgConfig());
const lines = [];
try {
  for (const { email, name, role } of accounts) {
    const found = await admin.listUsers({ search: { field: "email", value: email } });
    if (found.error) throw new Error(found.error.message);
    const existing = found.data.users.find((u) => u.email === email);
    const password = (existing && known.get(email)) || randomBytes(15).toString("base64url");
    const result = existing
      ? await admin.setUserPassword({ userId: existing.id, newPassword: password })
      : await admin.createUser({ email, password, name });
    if (result.error) throw new Error(`${email}: ${result.error.message}`);
    await pool.query(
      `insert into public.members (user_id, email, display_name, role) select id, email, $2, $3 from auth."user" where email = $1
       on conflict (user_id) do update set display_name = excluded.display_name, role = excluded.role`,
      [email, name, role],
    );
    lines.push(`${role}\t${email}\t${password}`);
  }
} finally {
  await pool.end();
}
writeFileSync(file, lines.join("\n") + "\n", { mode: 0o600 });
console.log(`Demo accounts are ready. Sign-in details: ${file}`);
