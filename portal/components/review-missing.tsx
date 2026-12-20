import { useTranslations } from "next-intl";
import { retryReviewAction } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { AutoRefresh } from "@/components/auto-refresh";

/** Shown while a version has no review, or none with a finished AI step: it is running, or it can be run again. */
export function ReviewMissing({ appId, running, aiOnly }: { appId: string; running: boolean; aiOnly?: boolean }) {
  const t = useTranslations("report");
  return running ? (
    <section className="panel p-5 text-sm" aria-live="polite">
      <AutoRefresh everyMs={4000} />
      {t("running")}
    </section>
  ) : (
    <section className="panel p-5">
      <h2 className="font-semibold">{t(aiOnly ? "noAi" : "noReview")}</h2>
      <p className="mt-1 mb-4 text-sm text-soft">{t(aiOnly ? "noAiText" : "noReviewText")}</p>
      <ActionForm action={retryReviewAction.bind(null, appId)} submit={t("again")} pendingLabel={t("pending")} />
    </section>
  );
}
