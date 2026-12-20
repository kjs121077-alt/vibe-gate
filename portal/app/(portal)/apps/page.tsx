import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { DataLevel, Empty, PageTitle, StatusPill, Time } from "@/components/ui";
import { asUser, requireMember } from "@/lib/server/session";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("catalog"))("title") };
}

export default async function CatalogPage() {
  await requireMember();
  const t = await getTranslations();
  const { data: apps, error } = await (await asUser())
    .from("apps")
    .select("id, name, description, data_level, status, updated_at, live_url, members!apps_owner_id_fkey(display_name)")
    .order("updated_at", { ascending: false })
    .limit(200);
  if (error) throw new Error(error.message);
  return (
    <>
      <PageTitle title={t("catalog.title")}>
        <Link href="/apps/new" className="btn-primary">
          {t("register.title")}
        </Link>
      </PageTitle>
      {apps.length === 0 ? (
        <Empty>{t("catalog.empty")}</Empty>
      ) : (
        <div className="panel overflow-x-auto">
          <table className="w-full min-w-[44rem] text-left text-sm">
            <thead className="border-b border-line text-soft">
              <tr>
                {(["app", "owner", "level", "status", "updated"] as const).map((h) => (
                  <th key={h} className="px-5 py-3 font-medium whitespace-nowrap">
                    {t(`catalog.${h}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {apps.map((app) => (
                <tr key={app.id} className="align-top hover:bg-paper/60">
                  <td className="max-w-sm px-5 py-3.5">
                    <Link href={`/apps/${app.id}`} className="font-medium underline-offset-2 hover:underline">
                      {app.name}
                    </Link>
                    {app.description && <p className="mt-0.5 line-clamp-2 text-soft">{app.description}</p>}
                  </td>
                  <td className="px-5 py-3.5 whitespace-nowrap">{app.members?.display_name}</td>
                  <td className="px-5 py-3.5">
                    <DataLevel level={app.data_level} />
                  </td>
                  <td className="px-5 py-3.5">
                    <StatusPill status={app.status} />
                    {app.live_url && (
                      <a href={app.live_url} target="_blank" rel="noreferrer" className="ml-2 whitespace-nowrap underline underline-offset-2">
                        {t("common.openLive")}
                      </a>
                    )}
                  </td>
                  <td className="px-5 py-3.5 text-soft">
                    <Time value={app.updated_at} />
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
