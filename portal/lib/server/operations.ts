import "server-only";
import { buckets, shape, type Period, type RawStats } from "../trace/stats";
import { isStale } from "./deploy";
import { asUser } from "./session";

export interface Attention {
  key: string;
  appId: string;
  appName: string;
  what: "reviewStopped" | "reviewFailed" | "deployStopped" | "deployFailed";
  /** The deployment step it stopped at. */
  step?: string;
  since: string;
}

/** Reads as the signed-in operator: row level security leaves out everything about the review itself. */
export async function loadOperations(period: Period, appId: string | null, offsetMinutes: number) {
  const db = await asUser();
  const now = Date.now();
  const { starts, size } = buckets(period, now, offsetMinutes);
  const today = new Date(buckets("7d", now, offsetMinutes).starts[6]).toISOString();
  const [read, apps, deployments, deployedToday] = await Promise.all([
    db.rpc("trace_stats", { p_from: new Date(starts[0]).toISOString(), p_bucket: `${size / 1000} seconds`, ...(appId ? { p_app: appId } : {}) }),
    db.from("apps").select("id, name, status, updated_at").order("name").limit(500),
    db.from("deployments").select("id, app_id, status, finished_at, updated_at, lease_until, created_at").order("created_at", { ascending: false }).limit(500),
    db.from("deployments").select("id", { count: "exact", head: true }).gte("created_at", today),
  ]);
  for (const { error } of [read, apps, deployments, deployedToday]) if (error) throw new Error(error.message);

  const attention: Attention[] = [];
  const newest = new Map<string, NonNullable<typeof deployments.data>[number]>();
  for (const d of deployments.data!) if (!newest.has(d.app_id)) newest.set(d.app_id, d);
  for (const app of apps.data!) {
    const base = { appId: app.id, appName: app.name };
    if (app.status === "reviewing" && isStale(app)) attention.push({ ...base, key: `r${app.id}`, what: "reviewStopped", since: app.updated_at });
    if (app.status === "review_failed") attention.push({ ...base, key: `r${app.id}`, what: "reviewFailed", since: app.updated_at });
    const d = newest.get(app.id);
    if (d && !d.finished_at && isStale(d)) attention.push({ ...base, key: d.id, what: "deployStopped", step: d.status, since: d.updated_at });
    if (d?.status === "failed") attention.push({ ...base, key: d.id, what: "deployFailed", since: d.updated_at });
  }
  return {
    stats: shape(read.data as unknown as RawStats, starts),
    apps: apps.data!.map(({ id, name }) => ({ id, name })),
    attention: attention.sort((a, b) => b.since.localeCompare(a.since)),
    deployedToday: deployedToday.count,
  };
}
