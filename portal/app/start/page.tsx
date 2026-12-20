import { redirect } from "next/navigation";
import { requireMember } from "@/lib/server/session";

/** Into the portal: each role starts where its work is. */
export default async function StartPage() {
  const { role } = await requireMember();
  redirect(role === "operator" ? "/overview" : role === "reviewer" ? "/approvals" : "/apps");
}
