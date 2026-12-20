"use client";

import { Menu, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef } from "react";
import { LanguageSwitch } from "./language-switch";

export function HomeMenu({ children }: { children: React.ReactNode }) {
  const t = useTranslations("shell");
  const menu = useRef<HTMLDetailsElement>(null);

  function close() {
    if (menu.current) menu.current.open = false;
  }

  return (
    <details
      className="group lg:hidden"
      ref={menu}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) close();
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          close();
          menu.current?.querySelector("summary")?.focus();
        }
      }}
    >
      <summary className="flex size-10 items-center justify-center">
        <Menu className="group-open:hidden" aria-label={t("menu")} />
        <X className="hidden group-open:block" aria-label={t("closeMenu")} />
      </summary>
      <div className="absolute inset-x-0 top-full flex flex-col items-start gap-3 border-y border-line bg-white px-6 py-4">
        <nav className="flex w-full flex-col font-semibold" onClick={close}>{children}</nav>
        <div className="sm:hidden"><LanguageSwitch /></div>
      </div>
    </details>
  );
}
