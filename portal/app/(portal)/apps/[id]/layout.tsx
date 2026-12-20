import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AppTabs, type Tab } from "@/components/app-tabs";
import { DataLevel, StatusPill } from "@/components/ui";
import { loadApp } from "@/lib/server/app-detail";

export async function generateMetadata({ params }: LayoutProps<"/apps/[id]">): Promise<Metadata> {
  return { title: (await loadApp((await params).id)).app.name };
}

export default async function AppLayout({ children, params }: LayoutProps<"/apps/[id]">) {
  const { app, versions, canSeeReport, canOperate } = await loadApp((await params).id);
  const t = await getTranslations();
  const tabs: Tab[] = canSeeReport ? ["overview", "review", "deployments", "history"] : canOperate ? ["overview", "deployments"] : [];
  return (
    <>
      <header className="mb-6">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <h1 className="text-2xl font-bold tracking-tight">{app.name}</h1>
          <StatusPill status={app.status} />
          <p className="flex flex-wrap gap-x-1.5 text-sm text-soft">
            <DataLevel level={app.data_level} />
            {versions[0] && <span>· {t("common.version", { version: String(versions[0].version) })}</span>}
            <span>· {app.members?.display_name}</span>
          </p>
        </div>
        {tabs.length > 0 && <AppTabs appId={app.id} tabs={tabs} />}
      </header>
      {children}
    </>
  );
}
