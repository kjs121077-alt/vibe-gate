"use client";

import { useTranslations } from "next-intl";

export default function PortalError({ reset }: { error: Error; reset: () => void }) {
  const t = useTranslations("errorPage");
  return (
    <div className="panel p-6">
      <h1 className="text-lg font-semibold">{t("title")}</h1>
      <p className="mt-1 mb-4 text-sm text-soft">{t("text")}</p>
      <button onClick={reset} className="btn-primary">
        {t("again")}
      </button>
    </div>
  );
}
