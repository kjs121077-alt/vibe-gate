import { pool } from "../../../lib/db";
import { requireUser } from "../../../lib/session";

export async function GET(request: Request) {
  const user = await requireUser(request);
  if (!user) return Response.json({ error: "Sign in first" }, { status: 401 });

  const id = new URL(request.url).searchParams.get("id");
  const result = await pool.query("select id, employee_id, reason, starts_on, ends_on from leave_requests where id = $1", [id]);
  return Response.json(result.rows[0] ?? null);
}
