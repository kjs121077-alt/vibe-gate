import type { DataLevel, Finding, RiskBand, ScoredFinding, Severity } from "./types";

const POINTS: Record<Severity, number> = { critical: 40, high: 20, medium: 8, low: 2 };
const DATA_FACTOR: Record<DataLevel, number> = { public: 0.8, internal: 1, confidential: 1.25, restricted: 1.5 };
const ORDER: Record<Severity, number> = { critical: 0, high: 1, medium: 2, low: 3 };

/**
 * Points add up and are capped at 100, so a reader can check the score by hand. The same rule
 * firing again adds a quarter of its points: ten copies of one mistake are one problem to fix,
 * not ten. More sensitive data raises every finding.
 */
export function score(findings: Finding[], dataLevel: DataLevel): { score: number; band: RiskBand; findings: ScoredFinding[] } {
  const seen = new Set<string>();
  const scored = [...findings]
    .sort((a, b) => ORDER[a.severity] - ORDER[b.severity])
    .map((finding) => {
      const base = POINTS[finding.severity] * DATA_FACTOR[dataLevel];
      const points = Math.max(1, Math.round(seen.has(finding.ruleId) ? base / 4 : base));
      seen.add(finding.ruleId);
      return { ...finding, points };
    });
  const total = Math.min(100, scored.reduce((sum, f) => sum + f.points, 0));
  return { score: total, band: band(total, scored), findings: scored };
}

/** One critical finding is never less than "high", whatever the sum. */
function band(total: number, findings: Finding[]): RiskBand {
  if (total >= 70) return "critical";
  if (total >= 40 || findings.some((f) => f.severity === "critical")) return "high";
  if (total >= 15) return "medium";
  return "low";
}
