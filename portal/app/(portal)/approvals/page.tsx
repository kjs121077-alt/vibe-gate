import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { BAND_TEXT, DataLevel, Empty, PageTitle, Time } from "@/components/ui";
import type { RiskBand } from "@/lib/review/types";
import { asUser, requireMember } from "@/lib/server/session";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("approvals"))("title") };
}

export default async function ApprovalsPage() {
  const member = await requireMember();
  if (member.role !== "reviewer") notFound();
  const t = await getTranslations("approvals");
  const { data, error } = await (await asUser())
    .from("apps")
    .select("id, name, data_level, members!apps_owner_id_fkey(display_name), submissions(version, created_at, reviews(risk_score, risk_band, created_at))")
    .eq("status", "awaiting_approval")
    .order("updated_at")
    .limit(200);
  if (error) throw new Error(error.message);
  return (
    <>
      <PageTitle title={t("title")} />
      {data.length === 0 ? (
        <Empty>{t("empty")}</Empty>
      ) : (
        <ul className="panel divide-y divide-line">
          {data.map((app) => {
            const latest = app.submissions.toSorted((a, b) => b.version - a.version)[0];
            const review = latest?.reviews.toSorted((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))[0];
            return (
              <li key={app.id} className="flex flex-wrap items-center gap-x-6 gap-y-2 px-5 py-4 text-sm">
                <p className={`w-12 text-2xl font-semibold tabular-nums ${review ? BAND_TEXT[review.risk_band as RiskBand] : ""}`}>{review?.risk_score}</p>
                <div className="min-w-48 flex-1">
                  <Link href={`/apps/${app.id}/review`} className="font-medium underline-offset-2 hover:underline">
                    {app.name}
                  </Link>
                  <p className="text-soft">{latest && t("from", { version: latest.version, name: app.members?.display_name ?? "" })}</p>
                </div>
                <DataLevel level={app.data_level} />
                {latest && (
                  <span className="text-soft">
                    <Time value={latest.created_at} />
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
