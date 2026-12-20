import { useTimeZone, useTranslations } from "next-intl";
import type { DataLevel as Level, RiskBand, Severity } from "@/lib/review/types";

const STATUS = {
  reviewing: "bg-paper text-soft",
  awaiting_approval: "bg-hold-bg text-hold",
  approved: "bg-go-bg text-go",
  rejected: "bg-stop-bg text-stop",
  review_failed: "bg-stop-bg text-stop",
};
const pill = "inline-block whitespace-nowrap rounded px-2 py-0.5 text-xs font-semibold";

export function StatusPill({ status }: { status: string }) {
  const t = useTranslations("status");
  const known = status as keyof typeof STATUS;
  return <span className={`${pill} ${STATUS[known]}`}>{t(known)}</span>;
}

const SEVERITY: Record<Severity, string> = {
  critical: "bg-stop text-white",
  high: "bg-stop-bg text-stop",
  medium: "bg-hold-bg text-hold",
  low: "bg-paper text-soft",
};

export function SeverityPill({ severity }: { severity: Severity }) {
  const t = useTranslations("severity");
  return <span className={`${pill} ${SEVERITY[severity]}`}>{t(severity)}</span>;
}

export const BAND_TEXT: Record<RiskBand, string> = { low: "text-go", medium: "text-hold", high: "text-stop", critical: "text-stop" };

const RUN: Record<string, string> = { ok: "bg-go-bg text-go", error: "bg-stop-bg text-stop", blocked: "bg-stop-bg text-stop", interrupted: "bg-hold-bg text-hold", running: "bg-main-soft text-main" };

/** How a run, or one step of it, ended. */
export function RunPill({ status }: { status: string }) {
  const t = useTranslations("traces.run");
  return <span className={`${pill} tracking-normal ${RUN[status]}`}>{t(status as "ok")}</span>;
}

/** Marks anything that is not real yet. Dashed, so it never reads as a status. */
export function StubTag({ simulated = false }: { simulated?: boolean }) {
  const t = useTranslations("common");
  return <span className="inline-block rounded border border-dashed border-soft px-1.5 py-0.5 text-xs font-medium whitespace-nowrap text-soft">{t(simulated ? "simulated" : "stub")}</span>;
}

export function DataLevel({ level }: { level: string }) {
  const t = useTranslations("level");
  return <span className="text-sm whitespace-nowrap">{t(level as Level)}</span>;
}

export function Time({ value, seconds = false }: { value: string; seconds?: boolean }) {
  const timeZone = useTimeZone();
  // The Swedish format is ISO order without the "T". It reads the same in both languages.
  const shown = new Intl.DateTimeFormat("sv-SE", { timeZone, dateStyle: "short", timeStyle: seconds ? "medium" : "short" }).format(new Date(value));
  return (
    <time dateTime={value} className="whitespace-nowrap tabular-nums">
      {shown} {timeZone === "Asia/Seoul" ? "KST" : "UTC"}
    </time>
  );
}

export function PageTitle({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <h1 className="text-2xl font-bold tracking-tight text-balance">{title}</h1>
      {children}
    </div>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="panel px-5 py-10 text-center text-sm text-soft">{children}</p>;
}
