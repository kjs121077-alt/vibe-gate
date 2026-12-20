import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Empty, PageTitle, Time } from "@/components/ui";
import { getText } from "@/lib/i18n/server";
import { DATA_LEVELS, type DataLevel } from "@/lib/review/types";
import { asUser, requireMember } from "@/lib/server/session";
import { firstBrokenAuditEntry } from "@/lib/server/workflow";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("audit"))("title") };
}

export default async function AuditPage() {
  const member = await requireMember();
  if (member.role !== "reviewer") notFound();
  const { data, error } = await (await asUser()).from("audit_log").select("*").order("seq", { ascending: false }).limit(200);
  if (error) throw new Error(error.message);
  const t = await getTranslations("audit");
  const level = await getTranslations("level");
  const text = await getText();
  const broken = await firstBrokenAuditEntry();
  const action = (code: string) => {
    const key = `action.${code.replace(".", "_")}` as Parameters<typeof t.has>[0];
    return t.has(key) ? t(key as "action.app_registered") : code;
  };
  return (
    <>
      <PageTitle title={t("title")}>
        {data.length > 0 && (
          <p className={`text-sm ${broken === null ? "text-go" : "font-medium text-stop"}`}>
            {broken === null ? t("intact") : t("broken", { entry: String(broken) })}
          </p>
        )}
      </PageTitle>
      {data.length === 0 ? (
        <Empty>{t("empty")}</Empty>
      ) : (
        <div className="panel overflow-x-auto">
          <table className="w-full min-w-[52rem] text-left text-sm">
            <thead className="border-b border-line text-soft">
              <tr>
                {(["number", "time", "who", "what", "app", "details", "hash"] as const).map((h) => (
                  <th key={h} className="px-4 py-3 font-medium whitespace-nowrap">
                    {t(h)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.map((entry) => (
                <tr key={entry.seq} className="align-top">
                  <td className="px-4 py-3 text-soft tabular-nums">{entry.seq}</td>
                  <td className="px-4 py-3 text-soft">
                    <Time value={entry.at} />
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">{entry.actor_name}</td>
                  <td className="px-4 py-3 font-medium whitespace-nowrap">{action(entry.action)}</td>
                  <td className="px-4 py-3">{entry.app_id ? <Link href={`/apps/${entry.app_id}`} className="underline-offset-2 hover:underline">{entry.app_name}</Link> : null}</td>
                  <td className="px-4 py-3 text-soft">{describe(entry.details as Record<string, unknown>, t, text, level)}</td>
                  <td className="px-4 py-3 font-mono text-xs text-soft" title={entry.hash}>
                    {entry.hash.slice(0, 8)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

type Audit = Awaited<ReturnType<typeof getTranslations<"audit">>>;

function describe(d: Record<string, unknown>, t: Audit, text: Awaited<ReturnType<typeof getText>>, level: (level: DataLevel) => string): string {
  return [
    d.version !== undefined && t("version", { version: String(d.version) }),
    d.mode === "simulated" && t("simulated"),
    d.source,
    DATA_LEVELS.includes(d.dataLevel as DataLevel) && t("data", { level: level(d.dataLevel as DataLevel) }),
    d.score !== undefined && t("risk", { score: String(d.score) }),
    d.findings !== undefined && t("findings", { count: Number(d.findings) }),
    d.ai && `AI ${d.ai}`,
    d.exception === true && t("exception"),
    d.reason && t("reason", { reason: String(d.reason) }),
    d.url,
    typeof d.error === "string" && text.storedError(d.errorText, d.error),
    typeof d.sha256 === "string" && `SHA-256 ${d.sha256.slice(0, 12)}`,
  ]
    .filter(Boolean)
    .join(", ");
}
