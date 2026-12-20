"use client";

import { useLocale, useTranslations } from "next-intl";
import { useTransition } from "react";
import { setLocaleAction } from "@/app/actions";
import { LOCALES } from "@/lib/i18n/locale";

const NAME = { en: "EN", ko: "한국어" };

/** Switches in place: the address, the filters and what was typed all stay. */
export function LanguageSwitch() {
  const current = useLocale();
  const t = useTranslations("shell");
  const [pending, start] = useTransition();
  return (
    <div role="group" aria-label={t("language")} className="flex rounded-md border border-line bg-panel p-0.5 text-sm">
      {LOCALES.map((locale) => (
        <button
          key={locale}
          type="button"
          lang={locale}
          aria-pressed={locale === current}
          disabled={pending}
          onClick={() => locale !== current && start(() => setLocaleAction(locale))}
          className={`rounded px-2.5 py-1 whitespace-nowrap ${locale === current ? "bg-main-soft font-medium text-main" : "text-soft hover:text-ink"}`}
        >
          {NAME[locale]}
        </button>
      ))}
    </div>
  );
}
