import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { BAND_TEXT, Time } from "@/components/ui";
import type { RiskBand } from "@/lib/review/types";
import { loadApp } from "@/lib/server/app-detail";

export default async function AppHistoryPage({ params }: PageProps<"/apps/[id]/history">) {
  const { app, versions, canSeeReport, traceOf } = await loadApp((await params).id);
  if (!canSeeReport) notFound();
  const t = await getTranslations();
  return (
    <section className="panel max-w-3xl">
      <h2 className="border-b border-line px-5 py-3.5 font-semibold">{t("app.versions")}</h2>
      <ol className="divide-y divide-line text-sm">
        {versions.map((v) => (
          <li key={v.id} className="grid grid-cols-[3.5rem_minmax(0,1fr)] gap-4 px-5 py-4">
            <p className={`text-2xl font-bold tabular-nums ${v.review ? BAND_TEXT[v.review.risk_band as RiskBand] : "text-disabled"}`}>
              <span className="sr-only">{v.review ? t("app.risk", { score: v.review.risk_score }) : t("report.noReview")}</span>
              <span aria-hidden>{v.review?.risk_score ?? "–"}</span>
            </p>
            <div>
              <p className="flex flex-wrap justify-between gap-x-4">
                <Link href={`/apps/${app.id}/review?v=${v.version}`} className="font-semibold underline-offset-2 hover:underline">
                  {t("common.version", { version: String(v.version) })}
                </Link>
                <span className="text-soft">
                  <Time value={v.created_at} />
                </span>
              </p>
              <p className="mt-0.5 break-words text-soft">
                {v.commit_sha ? t("app.commit", { source: v.source_label, commit: v.commit_sha.slice(0, 7) }) : v.source_label}
                {" · "}
                <code className="text-xs" title={v.source_sha256}>
                  SHA-256 {v.source_sha256.slice(0, 12)}
                </code>
                {traceOf(v.id) && (
                  <>
                    {" · "}
                    <Link href={`/traces/${traceOf(v.id)}`} className="text-main underline-offset-2 hover:underline">
                      {t("traces.see")}
                    </Link>
                  </>
                )}
              </p>
              {v.decision && (
                <p className="mt-1.5 break-words">
                  <span className={`font-semibold ${v.decision.outcome === "approved" ? "text-go" : "text-stop"}`}>
                    {t(v.decision.outcome !== "approved" ? "app.rejected" : v.decision.is_exception ? "app.approvedException" : "app.approved")}
                  </span>{" "}
                  {t("app.decidedBy", { name: v.decision.members?.display_name ?? "", reason: v.decision.reason })}
                </p>
              )}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
