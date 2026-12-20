"use client";

import Link from "next/link";
import { useSelectedLayoutSegment } from "next/navigation";
import { useTranslations } from "next-intl";

export type Tab = "overview" | "review" | "deployments" | "history";

export function AppTabs({ appId, tabs }: { appId: string; tabs: Tab[] }) {
  const t = useTranslations("appTabs");
  const current = useSelectedLayoutSegment() ?? "overview";
  return (
    <nav aria-label={t("label")} className="mt-5 flex gap-6 overflow-x-auto border-b border-line text-sm">
      {tabs.map((tab) => (
        <Link
          key={tab}
          href={tab === "overview" ? `/apps/${appId}` : `/apps/${appId}/${tab}`}
          aria-current={tab === current ? "page" : undefined}
          className={`-mb-px border-b-2 pb-2.5 whitespace-nowrap focus-visible:-outline-offset-2 ${tab === current ? "border-main font-semibold" : "border-transparent text-soft hover:text-ink"}`}
        >
          {t(tab)}
        </Link>
      ))}
    </nav>
  );
}
