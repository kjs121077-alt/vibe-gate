import type { Metadata } from "next";
import { IBM_Plex_Mono } from "next/font/google";
import { headers } from "next/headers";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages, getTranslations } from "next-intl/server";
// Split by character range, so a browser downloads only the Korean it shows.
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "./globals.css";

const plexMono = IBM_Plex_Mono({ variable: "--font-plex-mono", subsets: ["latin"], weight: ["400", "500"] });

/** The address this page was asked for, so links to the share image work on every environment. */
async function origin(): Promise<URL | undefined> {
  const sent = await headers();
  const host = sent.get("x-forwarded-host") ?? sent.get("host");
  const local = /^(localhost|127\.0\.0\.1)(:|$)/.test(host ?? "");
  const address = `${local ? "http" : "https"}://${host}`;
  return host && URL.canParse(address) ? new URL(address) : undefined;
}

/** Titles and descriptions for sharing follow those of each page. The image is app/opengraph-image.png. */
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("shell");
  return {
    metadataBase: await origin(),
    title: { default: "Vibe Gate", template: "%s · Vibe Gate" },
    description: t("tagline"),
    openGraph: { type: "website", siteName: "Vibe Gate", locale: (await getLocale()) === "ko" ? "ko_KR" : "en_US" },
    twitter: { card: "summary_large_image" },
  };
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const { shell, source, errorPage, appTabs, decision } = await getMessages();
  return (
    <html lang={await getLocale()} className={`${plexMono.variable} antialiased`}>
      <body className="font-sans">
        {/* Only the text that client components use is sent to the browser. */}
        <NextIntlClientProvider messages={{ shell, source, errorPage, appTabs, decision }}>{children}</NextIntlClientProvider>
      </body>
    </html>
  );
}
