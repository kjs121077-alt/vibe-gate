import type { Metadata } from "next";
import { X } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { FilterSelect } from "@/components/filter-select";
import { Empty, PageTitle, RunPill, StubTag, Time } from "@/components/ui";
import { requireMember } from "@/lib/server/session";
import { listTraces, traceText } from "@/lib/server/traces";
import { AT_LEAST, KINDS, readFilters, STATUSES } from "@/lib/trace/filters";
import { PERIODS } from "@/lib/trace/stats";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("traces"))("title") };
}

export default async function TracesPage({ searchParams }: PageProps<"/traces">) {
  if ((await requireMember()).role !== "operator") notFound();
  const query = await searchParams;
  const filters = readFilters(query);
  const t = await getTranslations("traces");
  const ops = await getTranslations("ops");
  const { time, step } = await traceText();
  const { rows, apps, next } = await listTraces(filters);

  const href = (change: Record<string, string | null>) => {
    const to = new URLSearchParams(Object.entries(query).flatMap(([k, v]) => (typeof v === "string" && k !== "after" ? [[k, v]] : [])));
    for (const [k, v] of Object.entries(change)) if (v === null) to.delete(k);
      else to.set(k, v);
    return to.size ? `/traces?${to}` : "/traces";
  };
  const times = [...new Set([...AT_LEAST, ...(filters.atLeast ? [filters.atLeast] : [])])].sort((a, b) => a - b);
  const filtered = filters.id !== null || filters.app || filters.kind || filters.status || filters.atLeast || filters.failedStep;

  return (
    <>
      <PageTitle title={t("title")}>
        <form action="/traces" className="flex gap-2">
          <input name="id" type="search" aria-label={t("search")} placeholder={t("search")} defaultValue={filters.id ?? ""} key={filters.id} maxLength={40} autoComplete="off" spellCheck={false} className="field w-56 py-1.5 font-mono" />
          <button className="btn-quiet py-1.5">{t("find")}</button>
        </form>
      </PageTitle>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <FilterSelect name="period" label={ops("period")} all={ops("periods.30d")} options={PERIODS.filter((p) => p !== "30d").map((p) => ({ value: p, label: ops(`periods.${p}`) }))} />
        <FilterSelect name="kind" label={t("kind")} all={t("allKinds")} options={KINDS.map((k) => ({ value: k, label: ops(k) }))} />
        <FilterSelect name="status" label={t("status")} all={t("allStatuses")} options={STATUSES.map((s) => ({ value: s, label: t(`run.${s}`) }))} />
        <FilterSelect name="atLeast" label={t("duration")} all={t("allDurations")} options={times.map((ms) => ({ value: String(ms), label: t("atLeast", { time: time(ms) }) }))} />
        <FilterSelect name="app" label={ops("appFilter")} all={ops("allApps")} options={apps.map((a) => ({ value: a.id, label: a.name }))} />
        {filters.failedStep && !filters.id && (
          <Link href={href({ failedStep: null })} className="inline-flex items-center gap-1.5 rounded-md bg-main-soft px-3 py-1.5 text-sm font-semibold text-main">
            {t("failedAt", { step: step(filters.failedStep) })}
            <X aria-hidden size={14} />
            <span className="sr-only">{t("remove")}</span>
          </Link>
        )}
        {filtered && (
          <Link href="/traces" className="text-sm text-soft underline-offset-2 hover:underline">
            {t("clear")}
          </Link>
        )}
      </div>

      {rows.length === 0 ? (
        <Empty>{t(filters.id ? "notFound" : filtered ? "noMatch" : "empty")}</Empty>
      ) : (
        <div className="panel overflow-x-auto">
          <table className="w-full min-w-[46rem] text-left text-sm">
            <thead className="border-b border-line text-soft">
              <tr>
                {(["status", "kind", "app", "started", "duration", "steps", "id"] as const).map((h) => (
                  <th key={h} scope="col" className={`px-4 py-3 font-medium whitespace-nowrap ${h === "duration" ? "text-right" : ""}`}>
                    {t(h)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((row) => {
                const failed = row.spans.find((s) => s.status === "error");
                const { version } = row.attributes as { version?: number };
                return (
                  <tr key={row.id} className="relative hover:bg-paper/60">
                    <td className="px-4 py-3">
                      <RunPill status={row.status} />
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {ops(row.kind as "review")} {row.deployments?.mode === "simulated" && <StubTag simulated />}
                    </td>
                    <td className="max-w-60 px-4 py-3">
                      {/* The link covers its whole row. */}
                      <Link href={`/traces/${row.id}`} className="font-medium underline-offset-2 after:absolute after:inset-0 hover:underline">
                        {row.apps?.name}
                      </Link>
                      {version !== undefined && <span className="ml-1.5 whitespace-nowrap text-soft">{t("version", { version: String(version) })}</span>}
                    </td>
                    <td className="px-4 py-3 text-soft">
                      <Time value={row.started_at} seconds />
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap tabular-nums">{row.duration_ms === null ? "–" : time(row.duration_ms)}</td>
                    <td className={`px-4 py-3 whitespace-nowrap ${failed ? "text-stop" : "text-soft"}`}>{failed ? t("failedAt", { step: step(failed.name) }) : t("stepCount", { count: row.spans.length })}</td>
                    <td className="px-4 py-3 font-mono text-xs text-soft">{row.id.slice(0, 8)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm">
        <p className="text-soft">{t("kept")}</p>
        <nav aria-label={t("pages")} className="flex gap-2">
          {filters.after && (
            <Link href={href({})} className="btn-quiet">
              {t("first")}
            </Link>
          )}
          {next && (
            <Link href={href({ after: next })} className="btn-quiet">
              {t("next")}
            </Link>
          )}
        </nav>
      </div>
    </>
  );
}
