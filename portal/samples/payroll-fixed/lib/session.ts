import { createServerAuth } from "@aws-amplifygen3/auth-js/server";
import { pool } from "./db";

/** The signed-in user, when payroll has given them access; otherwise null. */
export async function requirePayrollUser(request: Request) {
  const auth = createServerAuth({
    baseUrl: `${process.env.AMPLIFY_BACKEND_URL}/auth`,
    publishableKey: process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY!,
    headers: request.headers,
  });
  const { data } = await auth.getUser();
  if (!data.user) return null;
  const { rowCount } = await pool.query("select 1 from payroll_staff where user_id = $1", [data.user.id]);
  return rowCount ? data.user : null;
}
