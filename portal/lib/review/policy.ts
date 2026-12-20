import type { ErrorKey } from "../i18n/text";
import type { Role, Severity } from "./types";

export interface DecisionRequest {
  outcome: "approved" | "rejected";
  reason: string;
  acceptRisk: boolean;
  reviewer: { userId: string; role: Role };
  ownerId: string;
  appStatus: string;
  isLatestReview: boolean;
  severities: Severity[];
}

export type DecisionCheck = { ok: true; isException: boolean } | { ok: false; reason: ErrorKey };

/** Who may decide, and when. The database repeats the role, own-app and hash checks. */
export function checkDecision(r: DecisionRequest): DecisionCheck {
  if (r.reviewer.role !== "reviewer") return refuse("reviewerOnly");
  if (r.reviewer.userId === r.ownerId) return refuse("ownApp");
  if (!r.isLatestReview) return refuse("newerVersion");
  if (r.appStatus !== "awaiting_approval") return refuse("notWaiting");
  if (r.reason.trim().length < 10) return refuse("reasonShort");
  const isException = r.outcome === "approved" && r.severities.includes("critical");
  if (isException && !r.acceptRisk) return refuse("acceptRisk");
  return { ok: true, isException };
}

function refuse(reason: ErrorKey): DecisionCheck {
  return { ok: false, reason };
}
