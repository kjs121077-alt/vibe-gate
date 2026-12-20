import "server-only";
import { notFound } from "next/navigation";
import { getFormatter, getTimeZone, getTranslations } from "next-intl/server";
import { z } from "zod";
import { cursor, idRange, type TraceFilters } from "../trace/filters";
import { buckets } from "../trace/stats";
import { isStale } from "./deploy";
import { asUser } from "./session";

const PAGE = 50;

/** Durations and step names in the reader's language. */
export async function traceText() {
  const t = await getTranslations("ops");
  const format = await getFormatter();
  return {
    time(ms: number): string {
      if (ms < 1000) return t("milliseconds", { value: format.number(Math.round(ms)) });
      if (ms < 59_950) return t("seconds", { value: format.number(ms / 1000, { maximumFractionDigits: 1 }) });
      const seconds = Math.round(ms / 1000);
      return t("minutes", { minutes: String(Math.floor(seconds / 60)), seconds: String(seconds % 60) });
    },
    step(name: string): string {
      const key = `step.${name}` as "step.ai_review";
      return t.has(key) ? t(key) : name;
    },
  };
}

/** Minutes between UTC and the reader's clock, for days that start at the reader's midnight. */
export const readerOffset = async () => ((await getTimeZone()) === "Asia/Seoul" ? 540 : 0);

const LIST = "id, kind, status, attributes, started_at, duration_ms, apps(name), deployments(mode), spans(name, status)";

export async function listTraces(f: TraceFilters) {
  const db = await asUser();
  const range = f.id === null ? null : idRange(f.id);
  const apps = db.from("apps").select("id, name").order("name").limit(500);
  let found = f.failedStep && !f.id ? db.from("traces").select(`${LIST}, failed:spans!inner(id)` as typeof LIST).eq("failed.name", f.failedStep).eq("failed.status", "error") : db.from("traces").select(LIST);
  if (range) {
    found = found.gte("id", range[0]).lte("id", range[1]);
  } else {
    found = found.gte("started_at", new Date(buckets(f.period, Date.now(), await readerOffset()).starts[0]).toISOString());
    if (f.app) found = found.eq("app_id", f.app);
    if (f.kind) found = found.eq("kind", f.kind);
    if (f.status) found = found.eq("status", f.status);
    if (f.atLeast) found = found.gte("duration_ms", f.atLeast);
  }
  // The first condition is what the index uses; the second settles traces of the same moment.
  if (f.after) found = found.lte("started_at", f.after.startedAt).or(`started_at.lt."${f.after.startedAt}",id.lt.${f.after.id}`);
  // One more than a page, to know whether there is a next one.
  const searchable = f.id === null || range !== null;
  const [list, names] = await Promise.all([searchable ? found.order("started_at", { ascending: false }).order("id", { ascending: false }).limit(PAGE + 1) : { data: [], error: null }, apps]);
  for (const { error } of [list, names]) if (error) throw new Error(error.message);
  const rows = list.data!.slice(0, PAGE);
  return { rows, apps: names.data!, next: list.data!.length > PAGE ? cursor(rows[PAGE - 1]) : null };
}

/** One trace, for operators, reviewers and the app's owner: row level security decides. */
export async function loadTrace(id: string) {
  if (!z.uuid().safeParse(id).success) notFound();
  const db = await asUser();
  const { data: trace, error } = await db
    .from("traces")
    .select("*, apps(id, name, status, updated_at), deployments(mode, finished_at, updated_at, lease_until), spans(*)")
    .eq("id", id)
    .order("started_at", { referencedTable: "spans" })
    .order("id", { referencedTable: "spans" })
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!trace?.apps) notFound();

  const { apps: app, deployments: deployment } = trace;
  // Only the newest review can be run again: the portal always reviews the latest version.
  let reviewOpen = false;
  if (trace.kind === "review" && ["reviewing", "review_failed"].includes(app.status)) {
    const newest = await db.from("traces").select("id").eq("app_id", app.id).eq("kind", "review").order("started_at", { ascending: false }).limit(1);
    if (newest.error) throw new Error(newest.error.message);
    reviewOpen = newest.data[0]?.id === trace.id;
  }
  const reviewStale = app.status === "review_failed" || isStale(app);
  const deployOpen = Boolean(deployment && !deployment.finished_at);
  const deployStale = Boolean(deployment && isStale(deployment));
  return {
    trace,
    app,
    simulated: deployment?.mode === "simulated",
    /** Still reporting, so the page keeps itself up to date. */
    live: trace.status === "running" && ((reviewOpen && !reviewStale) || (deployOpen && !deployStale)),
    canRerun: reviewOpen && reviewStale,
    canContinue: deployOpen && deployStale,
  };
}
