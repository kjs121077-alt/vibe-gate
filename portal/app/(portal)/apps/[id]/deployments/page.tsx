import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { DeploymentPanel } from "@/components/deployment";
import { StubTag, Time } from "@/components/ui";
import { getText } from "@/lib/i18n/server";
import { loadApp } from "@/lib/server/app-detail";
import { approvedBlocker, deployMode, isStale } from "@/lib/server/deploy";

export default async function AppDeploymentsPage({ params }: PageProps<"/apps/[id]/deployments">) {
  const { app, versions, deployments, canSeeReport, canOperate, traceOf } = await loadApp((await params).id);
  if (!canOperate) notFound();
  const t = await getTranslations("deploy");
  const traces = await getTranslations("traces");
  const text = await getText();
  const [latest, ...earlier] = deployments;
  const approved = app.status === "approved" ? versions[0] : undefined;
  const blocker = canSeeReport && approved ? await approvedBlocker(approved.id) : null;
  const versionOf = (sha: string) => versions.find((v) => v.source_sha256 === sha)?.version;
  const past = [...(latest?.finished_at ? [latest] : []), ...earlier];
  return (
    <div className="max-w-3xl space-y-6">
      <DeploymentPanel
        app={app}
        approvedVersion={approved?.version ?? null}
        blocker={blocker && text.error(blocker)}
        latest={latest && { ...latest, error: text.storedError(latest.error_localized, latest.error) }}
        stale={Boolean(latest && isStale(latest))}
        mode={deployMode()}
        canDeploy={canSeeReport}
      />
      {past.length > 0 && (
        <section className="panel">
          <h2 className="border-b border-line px-5 py-3.5 font-semibold">{t("past")}</h2>
          <ul className="divide-y divide-line text-sm">
            {past.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3">
                <span className={`font-semibold ${d.status === "failed" ? "text-stop" : "text-go"}`}>{t(d.status === "failed" ? "resultFailed" : "resultOk")}</span>
                {versionOf(d.source_sha256) !== undefined && <span>{t("ofVersion", { version: String(versionOf(d.source_sha256)) })}</span>}
                {d.mode === "simulated" && <StubTag simulated />}
                {traceOf(d.id) && (
                  <Link href={`/traces/${traceOf(d.id)}`} className="text-main underline-offset-2 hover:underline">
                    {traces("see")}
                  </Link>
                )}
                <span className="ml-auto text-soft">
                  <Time value={d.created_at} />
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
