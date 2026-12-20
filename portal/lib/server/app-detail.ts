import "server-only";
import { notFound } from "next/navigation";
import { cache } from "react";
import { z } from "zod";
import { asUser, requireMember } from "./session";

/** One app as the signed-in member may see it. Every tab reads it, and each request loads it once. */
export const loadApp = cache(async (id: string) => {
  const member = await requireMember();
  if (!z.uuid().safeParse(id).success) notFound();
  const db = await asUser();
  const { data: app, error } = await db
    .from("apps")
    .select("id, name, description, data_level, status, updated_at, owner_id, live_url, live_version, members!apps_owner_id_fkey(display_name)")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!app) notFound();

  const [versions, deployments, traces] = await Promise.all([
    db
      .from("submissions")
      .select("id, version, source_label, commit_sha, source_sha256, created_at, reviews(*, decisions(outcome, is_exception, reason, decided_at, members(display_name)))")
      .eq("app_id", id)
      .order("version", { ascending: false }),
    db
      .from("deployments")
      .select("id, mode, status, error, error_localized, url, created_at, updated_at, finished_at, lease_until, source_sha256")
      .eq("app_id", id)
      .order("created_at", { ascending: false })
      .limit(20),
    // Newest first, so a version that was reviewed again leads to its last run.
    db.from("traces").select("id, submission_id, deployment_id").eq("app_id", id).order("started_at", { ascending: false }).limit(100),
  ]);
  if (versions.error) throw new Error(versions.error.message);
  if (deployments.error) throw new Error(deployments.error.message);

  if (traces.error) throw new Error(traces.error.message);

  const isOwner = app.owner_id === member.userId;
  const canSeeReport = isOwner || member.role === "reviewer";
  return {
    app,
    member,
    isOwner,
    canSeeReport,
    // Operators keep the pipeline moving: they can restart what stopped, without seeing the review.
    canOperate: canSeeReport || member.role === "operator",
    versions: versions.data.map(({ reviews, ...v }) => {
      // A version whose AI step failed can be reviewed again. The last result is the one that counts.
      const review = reviews.toSorted((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))[0] as (typeof reviews)[number] | undefined;
      return { ...v, review, decision: review && [review.decisions].flat()[0] };
    }),
    deployments: deployments.data,
    /** The trace of a review, by its version's ID, or of a deployment. Old traces are removed. */
    traceOf: (subject: string) => traces.data.find((t) => t.submission_id === subject || t.deployment_id === subject)?.id,
  };
});

export const loadFindings = cache(async (reviewId: string) => {
  const { data, error } = await (await asUser()).from("findings").select("*").eq("review_id", reviewId).order("id");
  if (error) throw new Error(error.message);
  return data;
});
