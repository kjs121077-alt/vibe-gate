import { getTranslations } from "next-intl/server";
import { LanguageSwitch } from "@/components/language-switch";
import { MenuButton, SectionName, Sidebar } from "@/components/sidebar";
import { asUser, requireMember } from "@/lib/server/session";

async function countWaiting(): Promise<number> {
  const { count, error } = await (await asUser()).from("apps").select("id", { count: "exact", head: true }).eq("status", "awaiting_approval");
  // A missing number in the menu must not take the page down with it.
  if (error) console.error("The waiting apps could not be counted", error.code);
  return count ?? 0;
}

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const member = await requireMember();
  const t = await getTranslations("shell");
  const menu = { name: member.name, role: member.role, waiting: member.role === "reviewer" ? await countWaiting() : 0 };
  return (
    <div className="flex">
      <a href="#content" className="sr-only focus:not-sr-only focus:absolute focus:z-10 focus:m-2 focus:rounded-md focus:bg-ink focus:px-3 focus:py-2 focus:text-sm focus:text-white">
        {t("skip")}
      </a>
      <Sidebar {...menu} />
      <div className="min-w-0 flex-1">
        <header className="flex h-14 items-center justify-between border-b border-line bg-panel px-5 md:px-8">
          <MenuButton {...menu} />
          <SectionName role={member.role} />
          <LanguageSwitch />
        </header>
        <main id="content" className="mx-auto max-w-6xl px-5 py-8 md:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
