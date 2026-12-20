import { useTranslations } from "next-intl";
import { continueDeploymentAction, deployAction } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { AutoRefresh } from "@/components/auto-refresh";
import { StubTag, Time } from "@/components/ui";
import { ACTIVE_STATUSES } from "@/lib/deploy/types";

export interface DeploymentRow {
  id: string;
  mode: string;
  status: string;
  error: string | null;
  url: string | null;
  created_at: string;
  source_sha256: string;
}

export function DeploymentPanel({
  app,
  approvedVersion,
  blocker,
  latest,
  stale,
  mode,
  canDeploy,
}: {
  app: { id: string; live_url: string | null; live_version: number | null };
  /** The latest version's number when it is approved, otherwise null. */
  approvedVersion: number | null;
  blocker: string | null;
  latest: DeploymentRow | undefined;
  stale: boolean;
  mode: "amplify" | "simulated" | null;
  /** Operators may continue a deployment, but not start one. */
  canDeploy: boolean;
}) {
  const t = useTranslations("deploy");
  const step = ACTIVE_STATUSES.indexOf(latest?.status as (typeof ACTIVE_STATUSES)[number]);
  const active = step >= 0;
  return (
    <section className="panel p-5 text-sm">
      <h2 className="mb-3 flex items-center gap-2 text-base font-semibold">
        {t("title")} {mode !== "amplify" && <StubTag simulated={mode !== null} />}
      </h2>

      {app.live_url && (
        <p className="mb-4">
          {t("live", { version: String(app.live_version) })}
          <a href={app.live_url} target="_blank" rel="noreferrer" className="mt-1 block break-all font-medium underline underline-offset-2">
            {app.live_url}
          </a>
        </p>
      )}

      {active && latest && (
        <>
          {!stale && <AutoRefresh everyMs={4000} />}
          <ol className="space-y-1.5" aria-live="polite">
            {ACTIVE_STATUSES.map((s, i) => (
              <li key={s} className={i === step ? "font-medium" : "text-soft"}>
                <span aria-hidden className="inline-block w-5">
                  {i < step ? "✓" : i === step ? "→" : ""}
                </span>
                {t(`step.${s}`)}
                <span className="sr-only">{", "}
                  {t(i < step ? "done" : i === step ? "current" : "notStarted")}</span>
              </li>
            ))}
          </ol>
          {stale && (
            <div className="mt-4">
              <p className="mb-3 text-soft">{t("stalled")}</p>
              <ActionForm action={continueDeploymentAction.bind(null, app.id)} submit={t("continue")} pendingLabel={t("pending")} />
            </div>
          )}
        </>
      )}

      {!active && latest?.status === "failed" && (
        <p className="mb-4 break-words rounded-md bg-stop-bg px-3 py-2 text-stop">
          {t("failed")} <Time value={latest.created_at} />. {latest.error}
        </p>
      )}
      {!active && latest?.status === "succeeded" && latest.mode === "simulated" && (
        <p className="mb-4 text-soft">{t("wasSimulated")}</p>
      )}

      {!active &&
        canDeploy &&
        (mode === null ? (
          <p className="text-soft">{t("notSetUp")}</p>
        ) : approvedVersion === null ? (
          <p className="text-soft">{t("needsApproval")}</p>
        ) : blocker ? (
          <p>
            <span className="font-medium">{t("blocked", { version: String(approvedVersion) })}</span> {blocker}
          </p>
        ) : app.live_version === approvedVersion ? null : (
          <>
            <p className="mb-3 text-soft">{t(mode === "simulated" ? "simulatedHint" : "hint")}</p>
            <ActionForm action={deployAction.bind(null, app.id)} submit={t("submit", { version: String(approvedVersion) })} pendingLabel={t("pending")} />
          </>
        ))}
    </section>
  );
}
