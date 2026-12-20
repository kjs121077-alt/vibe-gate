import { pool } from "../../../lib/db";
import { requirePayrollUser } from "../../../lib/session";

export async function GET(request: Request) {
  if (!process.env.DATABASE_URL) return Response.json({ error: "The payroll database is not connected." }, { status: 503 });

  const user = await requirePayrollUser(request);
  if (!user) return Response.json({ error: "Not allowed" }, { status: 401 });

  const department = new URL(request.url).searchParams.get("department");
  const result = await pool.query("select name, email, salary from employees where department = $1", [department]);
  return Response.json(result.rows);
}
