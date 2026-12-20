import { Check, Minus, X } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { submitVersionAction } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { ReviewMissing } from "@/components/review-missing";
import { SourceFields } from "@/components/source-fields";
import { StubTag } from "@/components/ui";
import { agentGateway } from "@/lib/platform";
import { loadApp } from "@/lib/server/app-detail";
import { isStale } from "@/lib/server/deploy";

type StepState = "done" | "now" | "stopped" | "later";

export default async function AppOverviewPage({ params }: PageProps<"/apps/[id]">) {
  const { app, member, versions, isOwner, canSeeReport, canOperate } = await loadApp((await params).id);
  const t = await getTranslations();
  const latest = versions[0];
  const live = Boolean(app.live_url);
  const liveIsLatest = live && app.live_version === latest?.version;
  const noReview = ["reviewing", "review_failed"].includes(app.status);
  const decided = app.status === "approved" || app.status === "rejected";

  const steps: [string, StepState][] = [
    [t("progress.submitted"), "done"],
    [t("progress.reviewed"), app.status === "review_failed" ? "stopped" : noReview ? "now" : "done"],
    [app.status === "rejected" ? t("status.rejected") : t("progress.approved"), app.status === "rejected" ? "stopped" : decided ? "done" : noReview ? "later" : "now"],
    [t("progress.deployed"), liveIsLatest ? "done" : app.status === "approved" ? "now" : "later"],
  ];

  const toDecide = app.status === "awaiting_approval" && member.role === "reviewer" && !isOwner;
  return (
    <div className="max-w-3xl space-y-6">
      {app.description && <p className="text-soft">{app.description}</p>}

      {canOperate && (
        <section className="panel p-5">
          <h2 className="sr-only">{t("progress.title")}</h2>
          <ol className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
            {steps.map(([label, state]) => (
              <li key={label} className={`flex items-center gap-2 ${state === "later" ? "text-soft" : "font-semibold"}`}>
                <StepMark state={state} />
                {label}
                <span className="sr-only">, {t(`progress.${state}`)}</span>
              </li>
            ))}
          </ol>
        </section>
      )}

      {!canSeeReport && <p className="panel p-5 text-sm text-soft">{t("app.private")}</p>}
      {canOperate && noReview && <ReviewMissing appId={app.id} running={app.status === "reviewing" && !isStale(app)} />}

      {canSeeReport && !noReview && latest?.review && (
        <section className="panel flex flex-wrap items-center justify-between gap-4 p-5">
          <div className="min-w-0 flex-1 basis-64">
            <h2 className="font-semibold">{t(toDecide ? "next.decide" : `next.${app.status as "awaiting_approval" | "approved" | "rejected"}`, { version: String(latest.version) })}</h2>
            <p className="mt-1 text-sm break-words text-soft">
              {latest.decision
                ? t("app.decidedBy", { name: latest.decision.members?.display_name ?? "", reason: latest.decision.reason })
                : t("next.score", { score: latest.review.risk_score })}
            </p>
          </div>
          {app.status === "approved" && !liveIsLatest ? (
            <Link href={`/apps/${app.id}/deployments`} className="btn-primary">
              {t("next.toDeploy")}
            </Link>
          ) : (
            <Link href={`/apps/${app.id}/review`} className={toDecide ? "btn-primary" : "btn-quiet"}>
              {t(toDecide ? "next.toDecide" : "next.toReview")}
            </Link>
          )}
        </section>
      )}

      {live && (
        <section className="panel p-5 text-sm">
          <h2 className="text-base font-semibold">{t("app.address")}</h2>
          <a href={app.live_url!} target="_blank" rel="noreferrer" className="mt-1 block break-all text-main underline underline-offset-2">
            {t("app.openVersion", { version: String(app.live_version) })}
          </a>
        </section>
      )}

      {isOwner && (
        <details className="panel p-5" open={app.status === "rejected"}>
          <summary className="font-semibold">{t("app.newVersion")}</summary>
          <ActionForm action={submitVersionAction.bind(null, app.id)} submit={t("app.submitNew")} pendingLabel={t("register.pending")} className="mt-4 space-y-4">
            <SourceFields />
          </ActionForm>
        </details>
      )}

      {canSeeReport && (
        <section className="panel p-5 text-sm">
          <h2 className="flex items-center gap-2 text-base font-semibold">
            {t("app.gateway")} {!agentGateway.connected && <StubTag />}
          </h2>
          <p className="mt-1 text-soft">{t("app.gatewayText")}</p>
        </section>
      )}
    </div>
  );
}

function StepMark({ state }: { state: StepState }) {
  const look = { done: "bg-go-bg text-go", now: "bg-main-soft text-main", stopped: "bg-stop-bg text-stop", later: "bg-paper text-disabled" }[state];
  const Icon = { done: Check, now: null, stopped: X, later: Minus }[state];
  return (
    <span aria-hidden className={`grid size-6 shrink-0 place-items-center rounded-full ${look}`}>
      {Icon ? <Icon size={14} strokeWidth={2.5} /> : <span className="size-2 rounded-full bg-main" />}
    </span>
  );
}
