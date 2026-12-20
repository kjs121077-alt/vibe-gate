import { createServerAuth } from "@aws-amplifygen3/auth-js/server";

/** The signed-in user, or null. */
export async function requireUser(request: Request) {
  const auth = createServerAuth({
    baseUrl: `${process.env.AMPLIFY_BACKEND_URL}/auth`,
    publishableKey: process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY!,
    headers: request.headers,
  });
  const { data } = await auth.getUser();
  return data.user ?? null;
}
