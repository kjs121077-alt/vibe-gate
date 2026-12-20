import "server-only";
import { createServerAuth } from "@aws-amplifygen3/auth-js/server";
import { createClient } from "@aws-amplifygen3/backend-client-js";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import type { Role } from "../review/types";
import type { Database } from "./database.types";

const backendUrl = () => process.env.AMPLIFY_BACKEND_URL!;
const publishableKey = () => process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY!;
const isSessionCookie = (name: string) => name.endsWith("amplifygen3.session_token");

export interface Member {
  userId: string;
  name: string;
  role: Role;
}

const getToken = cache(async () => {
  const auth = createServerAuth({ baseUrl: `${backendUrl()}/auth`, publishableKey: publishableKey(), cookies: await cookies() });
  const { data, error } = await auth.getSession();
  if (error) throw new Error(`The sign-in service did not answer: ${error.code ?? error.message}`);
  return data.session ? { userId: data.session.user.id, jwt: data.session.access_token } : null;
});

/** Data API client that acts as the signed-in user, so row level security decides what comes back. */
export async function asUser() {
  const token = await getToken();
  if (!token) redirect("/login");
  return createClient<Database>(backendUrl(), publishableKey(), { webTokenProvider: () => token.jwt });
}

/** The signed-in member, or null when signed out or not given access. */
export const getMember = cache(async (): Promise<Member | null> => {
  const token = await getToken();
  if (!token) return null;
  const { data, error } = await (await asUser()).from("members").select("user_id, display_name, role").eq("user_id", token.userId).maybeSingle();
  if (error) throw new Error(`Could not read the member: ${error.message}`);
  return data && { userId: data.user_id, name: data.display_name, role: data.role as Member["role"] };
});

/** Every page and every action calls this first. */
export async function requireMember(): Promise<Member> {
  const member = await getMember();
  if (!member) redirect("/login");
  return member;
}

export async function signInOnServer(email: string, password: string): Promise<"ok" | "invalid" | "unavailable"> {
  const answer = await fetch(`${backendUrl()}/auth/sign-in/email`, {
    method: "POST",
    headers: { apikey: publishableKey(), "content-type": "application/json", origin: new URL(backendUrl()).origin },
    body: JSON.stringify({ email, password }),
    cache: "no-store",
  }).catch(() => null);
  if (!answer || answer.status >= 500 || answer.status === 429) return "unavailable";
  if (!answer.ok) return "invalid";
  for (const header of answer.headers.getSetCookie()) {
    const [pair, ...attributes] = header.split(";");
    const name = pair.slice(0, pair.indexOf("=")).trim();
    const value = pair.slice(pair.indexOf("=") + 1);
    if (!isSessionCookie(name) || !value) continue; // a deployed backend first clears old variants
    const maxAge = attributes.find((a) => a.trim().toLowerCase().startsWith("max-age="))?.split("=")[1];
    (await cookies()).set(name, decodeURIComponent(value), {
      httpOnly: true,
      secure: name.startsWith("__"),
      sameSite: "lax",
      path: "/",
      maxAge: Number(maxAge) || undefined,
    });
    return "ok";
  }
  return "unavailable";
}

export async function signOutOnServer() {
  const jar = await cookies();
  const session = jar.getAll().filter((c) => isSessionCookie(c.name));
  await fetch(`${backendUrl()}/auth/sign-out`, {
    method: "POST",
    headers: {
      apikey: publishableKey(),
      "content-type": "application/json",
      origin: new URL(backendUrl()).origin,
      cookie: session.map((c) => `${c.name}=${encodeURIComponent(c.value)}`).join("; "),
    },
    body: "{}",
    cache: "no-store",
  }).catch(() => console.error("The backend session could not be ended; only the cookie was removed"));
  for (const { name } of session) jar.set(name, "", { path: "/", maxAge: 0, secure: name.startsWith("__"), httpOnly: true, sameSite: "lax" });
}

export const hasSession = async () => (await getToken()) !== null;
