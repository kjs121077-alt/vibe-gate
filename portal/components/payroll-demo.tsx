"use client";

import { ArrowRight, Check, ClipboardCheck, CodeXml, FileSearch, RotateCcw } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

const phases = [
  { key: "reject", icon: FileSearch },
  { key: "fix", icon: CodeXml },
  { key: "approve", icon: ClipboardCheck },
] as const;
const events = ["rejected", "ready", "approved"] as const;
const stages = ["review", ...events] as const;
const findings = ["secret", "query", "auth"] as const;

export function PayrollDemo() {
  const t = useTranslations("demo");
  const [stage, setStage] = useState<(typeof stages)[number]>("review");
  const heading = useRef<HTMLHeadingElement>(null);
  const phase = stage === "review" ? 0 : stage === "rejected" ? 1 : 2;
  const fixed = stage === "ready" || stage === "approved";
  const done = stage === "approved";
  const completed = events.slice(0, stages.indexOf(stage));
  const statusTone = {
    review: "bg-main-soft text-main",
    rejected: "bg-stop-bg text-stop",
    ready: "bg-hold-bg text-hold",
    approved: "bg-go-bg text-go",
  }[stage];

  const hasInteracted = useRef(false);

  useEffect(() => {
    if (hasInteracted.current) heading.current?.focus();
  }, [stage]);

  function advance() {
    hasInteracted.current = true;
    setStage(done ? "review" : stages[stages.indexOf(stage) + 1]);
  }

  return (
    <div className="mt-8 overflow-hidden rounded-2xl border border-line">
      <ol className="grid grid-cols-3 divide-x divide-line border-b border-line bg-paper" aria-label={t("flow")}>
        {phases.map(({ key, icon: Icon }, i) => (
          <li key={key} aria-current={phase === i && !done ? "step" : undefined}
            className={`flex items-center justify-center gap-1.5 px-2 py-3 text-center text-sm font-semibold sm:gap-2 sm:px-4 sm:py-4 ${phase === i && !done ? "bg-main-soft text-main" : "text-soft"}`}>
            {i < phase || done ? <Check aria-hidden size={17} className="shrink-0 text-go" /> : <Icon aria-hidden size={17} className="shrink-0" />}
            {t(`phase.${key}`)}
          </li>
        ))}
      </ol>
      <div className="grid gap-7 p-4 sm:p-7 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section aria-labelledby="demo-step">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="font-semibold text-soft">{t(fixed ? "version3" : "version1")}</span>
            <span className={`rounded-full px-2.5 py-1 font-semibold ${statusTone}`}>
              {t(`stage.${stage}.status`)}
            </span>
          </div>
          <h2 id="demo-step" tabIndex={-1} ref={heading} className="mt-3 text-2xl font-bold tracking-tight focus:outline-none sm:text-3xl">
            {t(`stage.${stage}.title`)}
          </h2>
          <p className="mt-2 leading-relaxed text-soft">{t(`stage.${stage}.text`)}</p>

          <ul className="mt-5 divide-y divide-line rounded-xl border border-line px-4">
            {findings.map((key) => (
              <li key={key} className="py-3">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  {fixed && <Check aria-hidden size={16} className="text-go" />}
                  <p className="font-semibold">{t(`finding.${key}.title`)}</p>
                </div>
                <p className="mt-1 text-sm leading-relaxed text-soft">{t(`finding.${key}.${stage === "review" ? "issue" : "fix"}`)}</p>
              </li>
            ))}
          </ul>
          <button type="button" onClick={advance} className="btn-primary mt-5 min-h-11 w-full gap-2 rounded-lg sm:w-auto">
            {t(`stage.${stage}.action`)}
            {done ? <RotateCcw aria-hidden size={17} /> : <ArrowRight aria-hidden size={17} />}
          </button>
        </section>

        <aside className="min-w-0 self-start rounded-xl border border-line bg-paper p-4 sm:p-5" aria-live="polite" aria-atomic="true">
          <p className="text-sm font-semibold text-soft">{t("risk")}</p>
          <p className="mt-1 text-soft"><strong className={`text-4xl font-bold tabular-nums ${fixed ? "text-go" : "text-stop"}`}>{fixed ? 0 : 100}</strong> / 100</p>
          <p className="mt-2 text-sm text-soft">{t(fixed ? "clear" : "issues")}</p>
          <h3 className="mt-5 border-t border-line pt-5 font-bold">{t("history")}</h3>
          <ol className="mt-3 space-y-3 text-sm">
            <li className="flex items-start gap-2"><Check aria-hidden size={16} className="shrink-0 text-main" />{t("submitted")}</li>
            {completed.map((event) => (
              <li key={event} className="flex items-start gap-2"><Check aria-hidden size={16} className="shrink-0 text-main" />{t(`stage.${event}.event`)}</li>
            ))}
          </ol>
        </aside>
      </div>
    </div>
  );
}
