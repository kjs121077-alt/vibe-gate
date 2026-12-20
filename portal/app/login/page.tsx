import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { signInAction, signOutAction } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { LanguageSwitch } from "@/components/language-switch";
import { getMember, hasSession } from "@/lib/server/session";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("login"))("title") };
}

export default async function LoginPage() {
  if (await getMember()) redirect("/start");
  const t = await getTranslations("login");
  const shell = await getTranslations("shell");
  const noAccess = await hasSession();
  return (
    <div className="flex min-h-dvh flex-col">
    <header className="flex h-14 items-center justify-between px-5 md:px-8">
      <Link href="/" className="text-sm text-soft hover:text-ink">
        {t("about")}
      </Link>
      <LanguageSwitch />
    </header>
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-5 pb-24">
      <h1 className="text-3xl font-bold tracking-tight">Vibe Gate</h1>
      <p className="mt-2 mb-8 text-soft">{t("intro")}</p>
      {noAccess ? (
        <form action={signOutAction} className="panel space-y-4 p-5">
          <p className="text-sm">{t("noAccess")}</p>
          <button className="btn-quiet">{shell("signOut")}</button>
        </form>
      ) : (
        <ActionForm action={signInAction} submit={t("submit")} pendingLabel={t("pending")}>
          <label className="block text-sm font-medium">
            {t("email")}
            <input className="field mt-1.5 font-normal" type="email" name="email" autoComplete="username" required />
          </label>
          <label className="block text-sm font-medium">
            {t("password")}
            <input className="field mt-1.5 font-normal" type="password" name="password" autoComplete="current-password" required />
          </label>
        </ActionForm>
      )}
    </main>
    </div>
  );
}
