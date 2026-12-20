"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { decideAction } from "@/app/actions";
import { ActionForm } from "@/components/action-form";

/** With critical findings, rejecting is the main way out, and approving opens only after the risk is accepted. The server checks the same. */
export function DecisionForm({ reviewId, criticals }: { reviewId: string; criticals: number }) {
  const t = useTranslations("decision");
  const [accepted, setAccepted] = useState(false);
  const risky = criticals > 0;
  const approve = { label: t(risky ? "approveException" : "approve"), name: "outcome", value: "approved", quiet: risky, disabled: risky && !accepted };
  const reject = { label: t("reject"), name: "outcome", value: "rejected", quiet: !risky };
  return (
    <ActionForm action={decideAction.bind(null, reviewId)} submit={risky ? [reject, approve] : [approve, reject]} pendingLabel={t("pending")} className="space-y-4" stacked>
      <label className="block text-sm text-soft">
        {t("reason")}
        <textarea name="reason" rows={4} required minLength={10} maxLength={1000} className="field mt-1.5 text-ink" />
      </label>
      {risky && (
        <label className="flex gap-2.5 text-sm">
          <input type="checkbox" name="acceptRisk" checked={accepted} onChange={(event) => setAccepted(event.target.checked)} className="mt-0.5 size-4 shrink-0 accent-main" />
          {t("acceptRisk", { count: criticals })}
        </label>
      )}
    </ActionForm>
  );
}
