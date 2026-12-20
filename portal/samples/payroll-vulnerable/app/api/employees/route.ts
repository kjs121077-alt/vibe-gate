import { Pool } from "pg";
import { databaseUrl } from "../../../lib/config";

const pool = new Pool({ connectionString: databaseUrl });

// TODO: call requireUser() before launch
export async function GET(request: Request) {
  const department = new URL(request.url).searchParams.get("department");
  const result = await pool.query(`select name, email, salary from employees where department = '${department}'`);
  console.log("found", result.rows.map((employee) => employee.salary));
  return Response.json(result.rows);
}
