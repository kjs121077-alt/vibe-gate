import type { Metadata } from "next";
import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { FilterSelect } from "@/components/filter-select";
import { Bars, Lines, StackedColumns, type Tick } from "@/components/charts";
import { StubTag, Time } from "@/components/ui";
import { loadOperations } from "@/lib/server/operations";
import { requireMember } from "@/lib/server/session";
import { readerOffset, traceText } from "@/lib/server/traces";
import { niceMax, niceSeconds, PERIODS } from "@/lib/trace/stats";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("ops"))("title") };
}

export default async function OperationsPage({ searchParams }: PageProps<"/overview">) {
  const member = await requireMember();
  if (member.role !== "operator") notFound();
  const query = await searchParams;
  const period = PERIODS.find((p) => p === query.period) ?? "7d";
  const appId = typeof query.app === "string" && /^[0-9a-f-]{36}$/.test(query.app) ? query.app : null;
  const t = await getTranslations("ops");
  const format = await getFormatter();
  const { stats, apps, attention, deployedToday } = await loadOperations(period, appId, await readerOffset());

  const { time, step } = await traceText();
  const ticks: Tick[] = stats.byTime.map((b, i) => ({
    label: format.dateTime(b.at, period === "24h" ? { hour: "2-digit", minute: "2-digit", hour12: false } : { month: "numeric", day: "numeric" }),
    shown: period === "7d" || (stats.byTime.length - 1 - i) % (period === "24h" ? 6 : 7) === 0,
  }));
  const max = Math.max(2, niceMax(Math.max(...stats.byTime.map((b) => b.ok + b.failed + b.open))));
  const maxTime = niceSeconds(Math.max(...stats.byTime.flatMap((b) => [b.median.review ?? 0, b.median.deployment ?? 0])) / 1000) * 1000;
  const periodHref = (p: string) => `/overview?${new URLSearchParams({ period: p, ...(appId ? { app: appId } : {}) })}`;
  /** The runs behind a number. */
  const runsHref = (filter: Record<string, string> = {}) => `/traces?${new URLSearchParams({ period, ...(appId ? { app: appId } : {}), ...filter })}`;
  const empty = <p className="py-8 text-center text-sm text-soft">{t("empty")}</p>;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight">{t("title")}</h1>
        <div className="flex flex-wrap gap-3">
          <nav aria-label={t("period")} className="flex rounded-md border border-line bg-panel p-0.5 text-sm">
            {PERIODS.map((p) => (
              <Link key={p} href={periodHref(p)} scroll={false} aria-current={p === period ? "true" : undefined} className={`rounded px-3 py-1.5 whitespace-nowrap ${p === period ? "bg-main font-semibold text-white" : "text-soft hover:text-ink"}`}>
                {t(`periods.${p}`)}
              </Link>
            ))}
          </nav>
          <FilterSelect name="app" label={t("appFilter")} all={t("allApps")} options={apps.map((a) => ({ value: a.id, label: a.name }))} />
        </div>
      </div>

      {attention.length > 0 && (
        <section aria-labelledby="attention">
          <h2 id="attention" className="sr-only">
            {t("attention")}
          </h2>
          <ul className="divide-y divide-panel overflow-hidden rounded-lg bg-stop-bg text-sm">
            {attention.slice(0, 5).map((a) => (
              <li key={a.key} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3">
                <span className="rounded bg-stop px-2 py-0.5 text-xs font-semibold text-white">{t(a.what.endsWith("Failed") ? "failed" : "stopped")}</span>
                <span className="font-semibold">{t(a.what, { app: a.appName, step: a.step && t.has(`step.${a.step}` as "step.building") ? t(`step.${a.step}` as "step.building") : "" })}</span>
                <span className="text-soft">
                  <Time value={a.since} />
                </span>
                <Link href={`/apps/${a.appId}${a.what.startsWith("deploy") ? "/deployments" : ""}`} className="ml-auto font-semibold underline-offset-2 hover:underline">
                  {t("open")}
                </Link>
              </li>
            ))}
          </ul>
          {attention.length > 5 && <p className="mt-2 text-sm text-soft">{t("moreAttention", { count: attention.length - 5 })}</p>}
        </section>
      )}

      <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Tile href={runsHref()} label={t("runs")} value={t("runCount", { count: stats.total })} note={t("runKinds", { reviews: stats.reviews, deployments: stats.deployments })} />
        <Tile
          href={stats.failed > 0 ? runsHref({ status: "error" }) : undefined}
          label={t("success")}
          value={stats.successRate === null ? null : format.number(stats.successRate, { style: "percent", maximumFractionDigits: 0 })}
          note={stats.successRate === null ? t("empty") : t("failedRuns", { count: stats.failed, open: stats.open })}
        />
        <Tile href={stats.slowest && stats.slowest.value >= 1 ? runsHref({ atLeast: String(Math.floor(stats.slowest.value)) }) : undefined} label={t(stats.slowest?.isP95 ? "p95" : "longest")} value={stats.slowest && time(stats.slowest.value)} note={t(!stats.slowest ? "empty" : stats.slowest.isP95 ? "p95Note" : "longestNote")} />
        <Tile
          label={t("cost")}
          value={stats.ai.cost === null ? null : format.number(stats.ai.cost, { style: "currency", currency: "USD", maximumFractionDigits: stats.ai.cost < 0.1 ? 4 : 2 })}
          note={stats.ai.modelCalls === 0 ? t("noModelCalls") : stats.ai.cost === null ? t("unknown") : t("tokens", { input: format.number(stats.ai.inputTokens), output: format.number(stats.ai.outputTokens) })}
        />
      </dl>
      {stats.simulated > 0 && (
        <p className="flex flex-wrap items-center gap-2 text-sm text-soft">
          <StubTag simulated /> {t("simulated", { count: stats.simulated })}
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title={t("byTime")} legend={[["bg-neutral", t("ok")], ["bg-stop", t("failed")], ["bg-line", t("unfinished")]]}>
          {stats.total === 0 ? (
            empty
          ) : (
            <>
              <StackedColumns
                ticks={ticks}
                max={max}
                format={(v) => (Number.isInteger(v) ? String(v) : "")}
                series={[
                  { color: "bg-neutral", values: stats.byTime.map((b) => b.ok) },
                  { color: "bg-stop", values: stats.byTime.map((b) => b.failed) },
                  { color: "bg-line", values: stats.byTime.map((b) => b.open) },
                ]}
                tips={stats.byTime.map((b) => [`${t("ok")} ${b.ok}`, `${t("failed")} ${b.failed}`, ...(b.open ? [`${t("unfinished")} ${b.open}`] : [])])}
              />
              <Table label={t("asTable")} head={[t("when"), t("ok"), t("failed"), t("unfinished")]} rows={stats.byTime.map((b, i) => [ticks[i].label, b.ok, b.failed, b.open])} />
            </>
          )}
        </Card>
        <Card title={t("durations")} legend={[["bg-main", t("deployment")], ["bg-second", t("review")]]}>
          {stats.slowest === null ? (
            empty
          ) : (
            <>
              <Lines
                ticks={ticks}
                max={maxTime}
                format={time}
                series={[
                  { stroke: "stroke-main", dot: "bg-main", values: stats.byTime.map((b) => b.median.deployment) },
                  { stroke: "stroke-second", dot: "bg-second", values: stats.byTime.map((b) => b.median.review) },
                ]}
                tips={stats.byTime.map((b) => (["deployment", "review"] as const).flatMap((kind) => (b.median[kind] === null ? [] : [`${t(kind)} ${time(b.median[kind])}`])))}
              />
              <Table
                label={t("asTable")}
                head={[t("when"), t("deployment"), t("review")]}
                rows={stats.byTime.map((b, i) => [ticks[i].label, b.median.deployment === null ? "–" : time(b.median.deployment), b.median.review === null ? "–" : time(b.median.review)])}
              />
            </>
          )}
        </Card>
        <Card title={t("failedSteps")}>
          {stats.total === 0 ? empty : stats.failedSteps.length === 0 ? <p className="py-4 text-sm text-soft">{t("noFailures")}</p> : <Bars color="bg-stop" rows={stats.failedSteps.map((s) => ({ label: step(s.name), value: s.value, shown: t("runCount", { count: s.count }), href: runsHref({ kind: s.kind, failedStep: s.name }) }))} />}
        </Card>
        <Card title={t("slowSteps")} note={t("slowStepsNote")}>
          {stats.slowSteps.length === 0 ? empty : <Bars color="bg-main" rows={stats.slowSteps.map((s) => ({ label: step(s.name), value: s.value, shown: time(s.value) }))} />}
        </Card>
      </div>

      <section className="panel flex flex-wrap gap-x-8 gap-y-2 px-5 py-4 text-sm">
        <h2 className="font-semibold">{t("limits")}</h2>
        <p>
          {t("deployedToday", { count: deployedToday ?? 0 })} <span className="text-soft">{t("noCap")}</span>
        </p>
        <p className="text-soft">{t("storage")}</p>
      </section>
    </div>
  );
}

function Tile({ label, value, note, href }: { href?: string; label: string; value: string | null; note: string }) {
  return (
    <div className={`panel relative p-4 ${href ? "hover:border-control" : ""}`}>
      <dt className="text-sm text-soft">
        {href ? (
          <Link href={href} className="after:absolute after:inset-0">
            {label}
          </Link>
        ) : (
          label
        )}
      </dt>
      <dd>
        <span className="block text-2xl font-bold tabular-nums">{value ?? "–"}</span>
        <span className="mt-0.5 block text-xs text-soft">{note}</span>
      </dd>
    </div>
  );
}

function Card({ title, legend, note, children }: { title: string; legend?: [string, string][]; note?: string; children: React.ReactNode }) {
  return (
    <section className="panel min-w-0 p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h2 className="font-semibold">{title}</h2>
        {note && <span className="text-xs text-soft">{note}</span>}
        {legend && (
          <ul className="flex gap-4 text-xs text-soft">
            {legend.map(([color, label]) => (
              <li key={label} className="flex items-center gap-1.5">
                <span aria-hidden className={`size-2.5 rounded-xs ${color}`} />
                {label}
              </li>
            ))}
          </ul>
        )}
      </div>
      {children}
    </section>
  );
}

function Table({ label, head, rows }: { label: string; head: string[]; rows: (string | number)[][] }) {
  return (
    <details className="mt-3 text-sm">
      <summary className="w-fit text-soft hover:text-ink">{label}</summary>
      <div className="mt-2 max-h-64 overflow-auto">
        <table className="w-full text-left tabular-nums">
          <thead className="text-soft">
            <tr>
              {head.map((h) => (
                <th key={h} scope="col" className="py-1 pr-4 font-normal">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map(([first, ...rest]) => (
              <tr key={first}>
                <th scope="row" className="py-1 pr-4 font-normal">
                  {first}
                </th>
                {rest.map((cell, i) => (
                  <td key={i} className="py-1 pr-4">
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
