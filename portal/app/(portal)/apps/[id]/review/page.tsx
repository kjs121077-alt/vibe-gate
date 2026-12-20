import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { CopyButton } from "@/components/copy-button";
import { DecisionForm } from "@/components/decision-form";
import { ReviewMissing } from "@/components/review-missing";
import { BAND_TEXT, SeverityPill, StubTag } from "@/components/ui";
import type { FindingText } from "@/lib/i18n/text";
import { getText } from "@/lib/i18n/server";
import { compareFindings } from "@/lib/review/compare";
import { fixPrompt } from "@/lib/review/fix-prompt";
import { SEVERITIES, type RiskBand, type Severity } from "@/lib/review/types";
import { loadApp, loadFindings } from "@/lib/server/app-detail";
import { isStale } from "@/lib/server/deploy";

type Finding = Awaited<ReturnType<typeof loadFindings>>[number] & FindingText & { fix: { before: string; after: string } | null };
interface Group {
  key: string;
  title: string;
  /** A file name, shown as code. Its rows then leave it out. */
  isFile: boolean;
  findings: Finding[];
}

export default async function ReviewPage({ params, searchParams }: PageProps<"/apps/[id]/review">) {
  const { app, member, versions, isOwner, canSeeReport } = await loadApp((await params).id);
  if (!canSeeReport) notFound();
  const query = await searchParams;
  const asked = typeof query.v === "string" ? query.v : null;
  const index = asked === null ? 0 : versions.findIndex((v) => String(v.version) === asked);
  const shown = versions[index];
  if (!shown) notFound();
  const { review, decision } = shown;
  const isLatest = index === 0;
  if (!review) return <ReviewMissing appId={app.id} running={isLatest && app.status === "reviewing" && !isStale(app)} />;

  const t = await getTranslations();
  const text = await getText();
  const findings: Finding[] = (await loadFindings(review.id)).map((f) => ({ ...f, fix: f.fix as Finding["fix"], ...text.finding(f.localized, f) }));
  const previous = versions.slice(index + 1).find((v) => v.review)?.review;
  const change = previous && compareFindings(await loadFindings(previous.id), await loadFindings(review.id));

  const severity = SEVERITIES.find((s) => s === query.severity);
  const source = query.source === "static" || query.source === "ai" ? query.source : undefined;
  const visible = findings.filter((f) => (!severity || f.severity === severity) && (!source || f.source === source));
  const criticals = findings.filter((f) => f.severity === "critical").length;
  const deciding = isLatest && app.status === "awaiting_approval" && member.role === "reviewer";

  const href = (change: { severity?: Severity; source?: string; v?: number }) => {
    const next = { v: isLatest ? undefined : shown.version, severity, source, ...change };
    const search = new URLSearchParams(Object.entries(next).flatMap(([k, value]) => (value === undefined ? [] : [[k, String(value)]])));
    return `/apps/${app.id}/review${search.size ? `?${search}` : ""}`;
  };

  // Someone fixing the app works file by file. Someone deciding looks first at what blocks approval.
  const groups: Group[] = deciding
    ? [
        { key: "blocking", title: t("report.blocking", { count: visible.filter((f) => f.severity === "critical").length }), isFile: false, findings: visible.filter((f) => f.severity === "critical") },
        { key: "rest", title: t("report.rest", { count: visible.filter((f) => f.severity !== "critical").length }), isFile: false, findings: visible.filter((f) => f.severity !== "critical") },
      ].filter((g) => g.findings.length > 0)
    : [...Map.groupBy(visible, (f) => f.file_path ?? "")].map(([path, inFile]) => ({ key: path, title: path || t("report.wholeApp"), isFile: path !== "", findings: inFile }));

  const report = (
    <div className="min-w-0 space-y-4">
      {versions.length > 1 && (
        <nav aria-label={t("report.versionLabel")} className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
          {versions.map((v, i) => (
            <Link key={v.id} href={`/apps/${app.id}/review${i === 0 ? "" : `?v=${v.version}`}`} aria-current={v === shown ? "page" : undefined} className={v === shown ? "font-semibold text-main" : "text-soft hover:text-ink"}>
              {t("common.version", { version: String(v.version) })}
            </Link>
          ))}
          {change && <span className="ml-auto text-soft">{t("report.change", change)}</span>}
        </nav>
      )}

      <section className="panel flex flex-wrap items-center gap-x-6 gap-y-4 p-5">
        <p className={`text-5xl font-bold tracking-tight tabular-nums ${BAND_TEXT[review.risk_band as RiskBand]}`}>{review.risk_score}</p>
        <div className="min-w-0 flex-1 basis-56">
          <h2 className="text-lg font-bold">
            {criticals > 0 ? t("report.fixFirst", { count: criticals }) : findings.length > 0 ? t("report.noBlocking") : t("report.clean")}
          </h2>
          <p className="mt-0.5 text-sm text-soft">
            {t(`band.${review.risk_band as RiskBand}`)} · {t("report.counts", { findings: findings.length, files: review.files_reviewed, skipped: review.files_skipped })}
          </p>
        </div>
        {isOwner && findings.length > 0 && (
          <CopyButton
            text={fixPrompt(t("report.promptIntro", { name: app.name }), t("report.promptOutro"), findings)}
            label={t("report.copyPrompt")}
            done={t("report.copied")}
            failed={t("report.copyFailed")}
          />
        )}
      </section>

      <p className="text-sm text-soft">
        <span className="font-semibold text-ink">{t("report.ai")}</span> {review.ai_mode === "stub" ? <StubTag /> : review.ai_model}{" "}
        {review.ai_status === "failed" ? t("report.aiFailed") : text.summary(review.ai_summary_localized, review.ai_summary)}
        {review.ai_mode === "stub" && ` ${t("report.aiStub")}`}
      </p>
      {isLatest && review.ai_status === "failed" && ["awaiting_approval", "reviewing", "review_failed"].includes(app.status) && (
        <ReviewMissing appId={app.id} running={app.status === "reviewing" && !isStale(app)} aiOnly />
      )}

      {findings.length === 0 ? (
        <p className="panel p-5 text-sm text-soft">{t("report.nothing")}</p>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 text-sm">
            <nav aria-label={t("report.bySeverity")} className="flex flex-wrap gap-2">
              <Filter href={href({ severity: undefined })} on={!severity}>
                {t("report.all")} {findings.length}
              </Filter>
              {SEVERITIES.map((s) => [s, findings.filter((f) => f.severity === s).length] as const).filter(([, count]) => count > 0).map(([s, count]) => (
                <Filter key={s} href={href({ severity: s })} on={severity === s}>
                  {t(`severity.${s}`)} {count}
                </Filter>
              ))}
            </nav>
            <nav aria-label={t("report.bySource")} className="flex gap-4 text-soft">
              {([undefined, "static", "ai"] as const).map((s) => (
                <Link key={s ?? "all"} href={href({ source: s })} scroll={false} aria-current={source === s ? "true" : undefined} className={source === s ? "font-semibold text-main" : "hover:text-ink"}>
                  {t(s === undefined ? "report.allSources" : s === "ai" ? "report.sourceAi" : "report.sourceRules")} {s && findings.filter((f) => f.source === s).length}
                </Link>
              ))}
            </nav>
          </div>

          {groups.length === 0 && (
            <p className="panel p-5 text-sm text-soft">
              {t("report.noMatch")}{" "}
              <Link href={href({ severity: undefined, source: undefined })} className="text-main underline underline-offset-2">
                {t("report.clear")}
              </Link>
            </p>
          )}
          {groups.map((group, g) => (
            <section key={group.key} className="panel overflow-hidden">
              <div className="flex items-baseline justify-between gap-4 border-b border-line bg-paper px-5 py-2.5 text-sm">
                <h3 className={`min-w-0 break-all ${group.isFile ? "font-mono text-[0.8125rem]" : "font-semibold"}`}>{group.title}</h3>
                {!deciding && <span className="shrink-0 text-soft">{t("report.inFile", { count: group.findings.length })}</span>}
              </div>
              <ul className="divide-y divide-line">
                {group.findings.map((f, i) => (
                  <li key={f.id}>
                    <details className="group" open={g === 0 && i === 0}>
                      <summary className="grid list-none grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-4 px-5 py-3 text-sm hover:bg-paper/60 focus-visible:-outline-offset-2 [&::-webkit-details-marker]:hidden">
                        <span className="min-w-14">
                          <SeverityPill severity={f.severity as Severity} />
                        </span>
                        <span>
                          <span className="font-semibold">{f.title}</span>
                          {!group.isFile && f.file_path && (
                            <span className="block font-mono text-xs break-all text-soft">
                              {f.file_path}
                              {f.line && `:${f.line}`}
                            </span>
                          )}
                        </span>
                        <span className="flex items-center gap-3 text-soft">
                          {group.isFile && f.line && <span className="whitespace-nowrap">{t("report.line", { line: String(f.line) })}</span>}
                          <span className="hidden sm:inline">{t(f.source === "ai" ? "report.sourceAi" : "report.sourceRules")}</span>
                          {f.source === "ai" && review.ai_mode === "stub" && <StubTag />}
                          <ChevronRight aria-hidden size={16} className="transition-transform group-open:rotate-90 motion-reduce:transition-none" />
                        </span>
                      </summary>
                      <dl className="grid gap-x-4 gap-y-3 px-5 pb-5 text-sm sm:grid-cols-[3.5rem_minmax(0,1fr)]">
                        <dt className="font-semibold text-soft">{t("report.why")}</dt>
                        <dd>{f.detail}</dd>
                        {f.evidence && (
                          <>
                            <dt className="font-semibold text-stop">{t("report.now")}</dt>
                            <dd className="overflow-x-auto rounded-md bg-stop-bg px-3 py-2">
                              <pre className="font-mono text-[0.8125rem]">{f.evidence}</pre>
                            </dd>
                          </>
                        )}
                        <dt className="font-semibold text-go">{t("report.fix")}</dt>
                        <dd className="rounded-md bg-go-bg px-3 py-2 break-words">{f.suggestion}</dd>
                        {f.fix && (
                          <>
                            <dt className="font-semibold text-soft">{t("report.edit")}</dt>
                            <dd className="min-w-0 space-y-2">
                              <Code label={t("report.before")} code={f.fix.before} />
                              <Code label={t("report.after")} code={f.fix.after} />
                              <p className="text-soft">{t("report.untested")}</p>
                            </dd>
                          </>
                        )}
                        <dt className="font-semibold text-soft">{t("report.rule")}</dt>
                        <dd className="text-soft">
                          <code>{f.rule_id}</code> · {t("report.points", { points: f.points })}
                        </dd>
                      </dl>
                    </details>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </>
      )}
    </div>
  );

  if (!deciding && !decision) return report;
  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_19rem]">
      {report}
      <aside className="panel p-5 lg:sticky lg:top-6">
        <h2 className="mb-3 text-lg font-bold">{t("decision.title")}</h2>
        {decision ? (
          <>
            <p className={`font-semibold ${decision.outcome === "approved" ? "text-go" : "text-stop"}`}>
              {t(decision.outcome !== "approved" ? "app.rejected" : decision.is_exception ? "app.approvedException" : "app.approved")}
            </p>
            <p className="mt-1 text-sm break-words">{t("app.decidedBy", { name: decision.members?.display_name ?? "", reason: decision.reason })}</p>
          </>
        ) : isOwner ? (
          <p className="text-sm text-soft">{t("decision.own")}</p>
        ) : (
          <DecisionForm key={review.id} reviewId={review.id} criticals={criticals} />
        )}
        <p className="mt-4 border-t border-line pt-4 text-sm text-soft">{t("decision.bound")}</p>
      </aside>
    </div>
  );
}

function Code({ label, code }: { label: string; code: string }) {
  return (
    <div className="rounded-md border border-line">
      <p className="border-b border-line bg-paper px-3 py-1 text-xs font-semibold text-soft">{label}</p>
      {/* Wrapped, because the part that changed is often at the end of a long line. */}
      <pre className="px-3 py-2 font-mono text-[0.8125rem] break-words whitespace-pre-wrap">{code}</pre>
    </div>
  );
}

function Filter({ href, on, children }: { href: string; on: boolean; children: React.ReactNode }) {
  return (
    <Link href={href} scroll={false} aria-current={on ? "true" : undefined} className={`rounded-full border px-3.5 py-1 whitespace-nowrap tabular-nums ${on ? "border-main bg-main font-semibold text-white" : "border-line bg-panel hover:border-control"}`}>
      {children}
    </Link>
  );
}
