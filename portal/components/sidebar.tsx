"use client";

import { ClipboardCheck, Gauge, LayoutGrid, ListTree, LogOut, Menu, Plus, ScrollText, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { useRef } from "react";
import { signOutAction } from "@/app/actions";
import type { Role } from "@/lib/review/types";

const LINKS = [
  { href: "/overview", label: "overview", icon: Gauge, roles: ["operator"] },
  { href: "/traces", label: "traces", icon: ListTree, roles: ["operator"] },
  { href: "/apps", label: "apps", icon: LayoutGrid, roles: ["developer", "reviewer", "operator"] },
  { href: "/approvals", label: "approvals", icon: ClipboardCheck, roles: ["reviewer"] },
  { href: "/audit", label: "audit", icon: ScrollText, roles: ["reviewer"] },
  { href: "/apps/new", label: "register", icon: Plus, roles: ["developer", "reviewer", "operator"] },
] as const satisfies { href: string; label: string; icon: typeof Menu; roles: Role[] }[];

interface Props {
  name: string;
  role: Role;
  /** Apps waiting for a decision, for reviewers. */
  waiting: number;
}

function Panel({ name, role, waiting, onNavigate }: Props & { onNavigate?: () => void }) {
  const path = usePathname();
  const t = useTranslations("shell");
  const links = LINKS.filter((l) => (l.roles as readonly Role[]).includes(role));
  // The longest match wins, so an app's page marks "Apps" and the form marks only itself.
  const active = links.filter((l) => path === l.href || path.startsWith(`${l.href}/`)).sort((a, b) => b.href.length - a.href.length)[0];
  return (
    <>
      <nav aria-label={t("mainMenu")} className="flex-1 space-y-0.5 overflow-y-auto px-3">
        {links.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            aria-current={href === active?.href ? "page" : undefined}
            className={`flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm ${href === active?.href ? "bg-main-soft font-semibold text-main" : "text-soft hover:bg-paper hover:text-ink"}`}
          >
            <Icon aria-hidden size={17} strokeWidth={1.75} />
            {t(label)}
            {label === "approvals" && waiting > 0 && (
              <span className="ml-auto rounded bg-hold-bg px-1.5 text-xs font-medium text-hold tabular-nums">
                <span aria-hidden>{waiting}</span>
                <span className="sr-only">{t("waiting", { count: waiting })}</span>
              </span>
            )}
          </Link>
        ))}
      </nav>
      <div className="border-t border-line p-3 text-sm">
        <div className="px-2.5 py-1">
          <p className="truncate font-medium">{name}</p>
          <p className="text-soft">{t(`role.${role}`)}</p>
        </div>
        <form action={signOutAction}>
          <button className="mt-1 flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-soft hover:bg-paper hover:text-ink">
            <LogOut aria-hidden size={17} strokeWidth={1.75} />
            {t("signOut")}
          </button>
        </form>
      </div>
    </>
  );
}

const Brand = () => (
  <Link href="/start" className="text-base font-bold tracking-tight">
    Vibe Gate
  </Link>
);

/** Where the reader is, in the top bar. Below 768px the menu button and the name take its place. */
export function SectionName({ role }: { role: Role }) {
  const path = usePathname();
  const t = useTranslations("shell");
  const link = LINKS.filter((l) => (l.roles as readonly Role[]).includes(role) && (path === l.href || path.startsWith(`${l.href}/`))).sort((a, b) => b.href.length - a.href.length)[0];
  return <p className="hidden text-sm text-soft md:block">{link && (path === link.href ? t(link.label) : <Link href={link.href} className="hover:text-ink">{t(link.label)}</Link>)}</p>;
}

export function Sidebar(props: Props) {
  return (
    <aside className="sticky top-0 hidden h-dvh w-56 shrink-0 flex-col border-r border-line bg-panel md:flex">
      <div className="flex h-14 items-center px-5">
        <Brand />
      </div>
      <Panel {...props} />
    </aside>
  );
}

/** The same menu below 768px. A modal dialog, so the keyboard stays inside and Escape closes it. */
export function MenuButton(props: Props) {
  const t = useTranslations("shell");
  const dialog = useRef<HTMLDialogElement>(null);
  const close = () => dialog.current?.close();
  return (
    <div className="flex items-center gap-2 md:hidden">
      <button type="button" aria-label={t("menu")} aria-haspopup="dialog" onClick={() => dialog.current?.showModal()} className="-ml-2 rounded-md p-2 hover:bg-paper">
        <Menu aria-hidden size={20} />
      </button>
      <Brand />
      <dialog
        ref={dialog}
        aria-label={t("mainMenu")}
        onClick={(event) => event.target === dialog.current && close()}
        className="m-0 h-dvh max-h-none w-64 max-w-[85vw] border-r border-line bg-panel text-ink backdrop:bg-ink/40"
      >
        <div className="flex h-full flex-col">
          <div className="flex h-14 shrink-0 items-center justify-between pr-2 pl-5">
            <span className="font-semibold tracking-tight">Vibe Gate</span>
            <button type="button" aria-label={t("closeMenu")} onClick={close} className="rounded-md p-2 hover:bg-paper">
              <X aria-hidden size={20} />
            </button>
          </div>
          <Panel {...props} onNavigate={close} />
        </div>
      </dialog>
    </div>
  );
}
