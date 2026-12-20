import type { Metadata } from "next";
import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";
import { continueDeploymentAction } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { AutoRefresh } from "@/components/auto-refresh";
import { CopyButton } from "@/components/copy-button";
import { ReviewMissing } from "@/components/review-missing";
import { RunPill, StubTag, Time } from "@/components/ui";
import { requireMember } from "@/lib/server/session";
import { loadTrace, traceText } from "@/lib/server/traces";
import { timeline } from "@/lib/trace/timeline";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("traces"))("one") };
}

const BAR: Record<string, string> = { ok: "bg-main", error: "bg-stop" };
/** The facts a trace may hold (see lib/trace/trace.ts), in the order they are shown. */
const FACTS = ["files_read", "files_skipped", "findings", "score", "ai_mode", "ai_status", "model", "input_tokens", "output_tokens", "estimated_cost_usd", "amplify_deployment_id"] as const;

export default async function TracePage({ params }: PageProps<"/traces/[id]">) {
  const member = await requireMember();
  const { trace, app, simulated, live, canRerun, canContinue } = await loadTrace((await params).id);
  const t = await getTranslations();
  const format = await getFormatter();
  const { time, step } = await traceText();
  const { steps, total, between } = timeline(trace, trace.spans);
  const { version } = trace.attributes as { version?: number };
  const kind = trace.kind as "review" | "deployment";

  const facts = (attributes: unknown) =>
    FACTS.flatMap((name) => {
      const value = (attributes as Record<string, string | number>)[name];
      if (value === undefined) return [];
      const shown =
        name === "estimated_cost_usd"
          ? format.number(Number(value), { style: "currency", currency: "USD", maximumFractionDigits: 4 })
          : name === "ai_mode" && value === "stub"
            ? t("traces.stubbed")
            : name === "amplify_deployment_id" && value === "simulated"
              ? t("traces.nothingCreated")
              : typeof value === "number"
                ? format.number(value)
                : value;
      return [[t(`traces.fact.${name}`), shown] as const];
    });
  /** The stored code, and what it means when the portal knows it and it needs no further values. */
  const reason = (code: string) => {
    const key = `errors.${code}` as "errors.unexpected";
    const known = /^\w+$/.test(code) && t.has(key) && !String(t.raw(key)).includes("{");
    return (
      <>
        <code className="text-xs">{code}</code>
        {known && <span className="ml-2">{t(key)}</span>}
      </>
    );
  };

  return (
    <div className="space-y-4">
      {live && <AutoRefresh everyMs={4000} />}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex flex-wrap items-center gap-x-3 gap-y-2 text-2xl font-bold tracking-tight">
            {t(`traces.heading.${kind}`, { app: app.name })} <RunPill status={trace.status} /> {simulated && <StubTag simulated />}
          </h1>
          <p className="mt-1 font-mono text-xs break-all text-soft">{trace.id}</p>
        </div>
        <CopyButton quiet text={trace.id} label={t("traces.copy")} done={t("traces.copied")} failed={t("traces.copyFailed")} />
      </div>

      <dl className="panel grid grid-cols-2 gap-x-6 gap-y-4 p-5 text-sm lg:grid-cols-4">
        <Fact label={t("traces.app")}>
          <Link href={`/apps/${app.id}${kind === "deployment" ? "/deployments" : ""}`} className="text-main underline underline-offset-2">
            {app.name}
          </Link>{" "}
          {version !== undefined && t("traces.version", { version: String(version) })}
        </Fact>
        <Fact label={t("traces.started")}>
          <Time value={trace.started_at} seconds />
        </Fact>
        <Fact label={t("traces.duration")}>{trace.ended_at ? time(total) : t("traces.notEnded")}</Fact>
        <Fact label={t("traces.between")}>{time(between)}</Fact>
        {facts(trace.attributes).map(([label, value]) => (
          <Fact key={label} label={label}>
            {value}
          </Fact>
        ))}
      </dl>

      {trace.error_code && (
        <p className="rounded-md bg-stop-bg px-4 py-3 text-sm break-words text-stop">
          <span className="mr-2 font-semibold">{t("traces.reason")}</span>
          {reason(trace.error_code)}
        </p>
      )}
      {canRerun && <ReviewMissing appId={app.id} running={false} />}
      {canContinue && (
        <section className="panel p-5 text-sm">
          <p className="mb-3">{t("deploy.stalled")}</p>
          <ActionForm action={continueDeploymentAction.bind(null, app.id)} submit={t("deploy.continue")} pendingLabel={t("deploy.pending")} />
        </section>
      )}

      <section className="panel text-sm">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line px-5 py-3.5">
          <h2 className="text-base font-semibold">{t("traces.timeline")}</h2>
          <p className="text-xs text-soft">{t("traces.notRecorded")}</p>
        </div>
        {steps.length === 0 ? (
          <p className="px-5 py-8 text-center text-soft">{t("traces.noSteps")}</p>
        ) : (
          <>
            <div aria-hidden className="hidden grid-cols-[11rem_minmax(0,1fr)_6rem] gap-4 px-5 pt-3 text-xs text-soft tabular-nums md:grid">
              <span />
              <span className="flex justify-between">
                {[0, 0.5, 1].map((part) => (
                  <span key={part}>{time(total * part)}</span>
                ))}
              </span>
            </div>
            <ol className="divide-y divide-line">
              {steps.map((s) => (
                <li key={s.id}>
                  <details open={s.status === "error"} className="group">
                    <summary className="grid list-none grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-5 py-3 hover:bg-paper/60 md:grid-cols-[11rem_minmax(0,1fr)_6rem] [&::-webkit-details-marker]:hidden">
                      <span className="flex items-center gap-1.5 font-medium">
                        <ChevronRight aria-hidden size={14} className="shrink-0 text-soft group-open:rotate-90" />
                        {step(s.name)}
                        {s.status !== "ok" && <RunPill status={s.status} />}
                      </span>
                      <span aria-hidden className="relative hidden h-4 rounded bg-paper md:block">
                        <span className={`absolute inset-y-0 min-w-1 rounded-sm ${BAR[s.status] ?? "bg-neutral"}`} style={{ left: `min(${s.left}%, 100% - 0.25rem)`, width: `${s.width}%` }} />
                      </span>
                      <span className="text-right whitespace-nowrap tabular-nums">{s.status === "running" ? "–" : time(s.ms)}</span>
                    </summary>
                    <dl className="grid grid-cols-2 gap-x-6 gap-y-3 bg-paper/60 px-5 py-4 md:pl-10 lg:grid-cols-4">
                      <Fact label={t("traces.startedAfter")}>{time(s.offset)}</Fact>
                      <Fact label={t("traces.share")}>{format.number(s.width / 100, { style: "percent", maximumFractionDigits: 1 })}</Fact>
                      {facts(s.attributes).map(([label, value]) => (
                        <Fact key={label} label={label}>
                          {value}
                        </Fact>
                      ))}
                      {s.error_code && (
                        <div className="col-span-full">
                          <Fact label={t("traces.reason")}>{reason(s.error_code)}</Fact>
                        </div>
                      )}
                    </dl>
                  </details>
                </li>
              ))}
            </ol>
          </>
        )}
      </section>

      {member.role === "operator" && (
        <p className="text-sm">
          <Link href={`/traces?app=${app.id}`} className="text-main underline-offset-2 hover:underline">
            {t("traces.sameApp")}
          </Link>
        </p>
      )}
    </div>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-soft">{label}</dt>
      <dd className="mt-0.5 break-words">{children}</dd>
    </div>
  );
}
