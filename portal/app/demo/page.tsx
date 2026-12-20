import type { Metadata } from "next";
import Link from "next/link";
import { NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations } from "next-intl/server";
import { ArrowLeft } from "lucide-react";
import { GateMark } from "@/components/home-art";
import { LanguageSwitch } from "@/components/language-switch";
import { PayrollDemo } from "@/components/payroll-demo";
import styles from "../home.module.css";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("demo");
  return { title: t("title"), description: t("intro"), alternates: { canonical: "/demo" } };
}

export default async function DemoPage() {
  const t = await getTranslations("demo");
  const { demo } = await getMessages();

  return (
    <div className={`${styles.home} min-h-dvh`}>
      <header className="border-b border-line">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-5 sm:px-8">
          <Link href="/" aria-label="Vibe Gate" className="flex items-center gap-2 text-xl font-extrabold tracking-tight">
            <GateMark /> Vibe Gate
          </Link>
          <LanguageSwitch />
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-5 pt-8 pb-16 sm:px-8 sm:pt-12">
        <Link href="/" className="inline-flex items-center gap-2 text-sm font-semibold text-soft hover:text-main">
          <ArrowLeft aria-hidden size={16} /> {t("home")}
        </Link>
        <h1 className="mt-5 text-3xl font-extrabold tracking-tight sm:text-5xl">{t("title")}</h1>
        <p className="mt-3 max-w-2xl text-base leading-relaxed text-soft sm:text-lg">{t("intro")}</p>
        <NextIntlClientProvider messages={{ demo }}>
          <PayrollDemo />
        </NextIntlClientProvider>
        <p className="mt-6 max-w-3xl text-sm leading-relaxed text-soft">{t("disclosure")}</p>
      </main>
    </div>
  );
}
