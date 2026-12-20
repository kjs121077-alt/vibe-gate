"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

export function SourceFields() {
  const t = useTranslations("source");
  const [type, setType] = useState<"zip" | "github">("zip");
  return (
    <fieldset className="space-y-3">
      <legend className="mb-1.5 text-sm font-medium">{t("legend")}</legend>
      <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
        {(["zip", "github"] as const).map((value) => (
          <label key={value} className="flex items-center gap-2">
            <input type="radio" name="sourceType" value={value} checked={type === value} onChange={() => setType(value)} className="accent-main" />
            {t(value)}
          </label>
        ))}
      </div>
      {type === "zip" ? (
        <label className="block text-sm">
          <span className="sr-only">{t("zipFile")}</span>
          <input type="file" name="archive" accept=".zip,application/zip" required className="field file:mr-3 file:rounded file:border-0 file:bg-paper file:px-3 file:py-1 file:font-medium" />
          <span className="mt-1.5 block text-soft">{t("zipHint")}</span>
        </label>
      ) : (
        <label className="block text-sm">
          <span className="sr-only">{t("repoUrl")}</span>
          <input type="url" name="repoUrl" required placeholder="https://github.com/owner/repo" className="field" />
          <span className="mt-1.5 block text-soft">{t("repoHint")}</span>
        </label>
      )}
    </fieldset>
  );
}
