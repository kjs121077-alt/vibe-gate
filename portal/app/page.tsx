import { ArrowRight, ChevronDown, CirclePlay, Trophy, Bot, Check, Clock, Coins, Copy, FolderUp, Gauge, Languages, Link2, ListTree, Users, X, type LucideIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import type { CSSProperties } from "react";
import { getTranslations } from "next-intl/server";
import { Architecture, type ArchitectureText } from "@/components/architecture";
import { HeroArt } from "@/components/hero-art";
import { GateMark } from "@/components/home-art";
import { ReviewExample } from "@/components/review-example";
import { HomeMenu } from "@/components/home-menu";
import { LanguageSwitch } from "@/components/language-switch";
import { StageTabs, type StageTab } from "@/components/stage-tabs";
import { SeverityPill, StubTag } from "@/components/ui";
import { deployMode } from "@/lib/server/deploy";
import { getMember } from "@/lib/server/session";
import styles from "./home.module.css";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("home");
  return { title: { absolute: `Vibe Gate: ${t("tagline")}` }, description: t("intro"), alternates: { canonical: "/" } };
}

type Sub = { title: string; text: string };
/** In the order of the texts. The last one is not built yet. */
const SUB_ICON: LucideIcon[] = [Gauge, ListTree, Copy, Coins, Users, FolderUp, Languages, Bot];
/** Four entries in a row from the preview's own audit log. `entry` is the place in the texts. */
const LOG = [
  { entry: 2, who: "Riley Park", hash: "d4e06ea1" },
  { entry: 0, who: "Dana Kim", hash: "5de7ae73" },
  { entry: 1, who: "Vibe Gate", hash: "2733ec52" },
  { entry: 3, who: "Riley Park", hash: "9910eb5f" },
];
/** The place of a row in its panel, for the animation. */
const order = (i: number) => ({ "--i": i }) as CSSProperties;
const wide = "mx-auto w-full max-w-[1200px] px-5 md:px-10";
const heading = "text-3xl font-bold tracking-tight text-balance break-keep sm:text-4xl sm:leading-tight";

/** What the project is, for anyone. The portal itself is behind Sign in. */
export default async function HomePage() {
  const t = await getTranslations("home");
  const finding = await getTranslations("findings");
  const demo = await getTranslations("demo");
  // This page has to open even when the sign-in service does not answer.
  const signedIn = Boolean(await getMember().catch(() => null));
  const portal = signedIn ? "/start" : "/login";
  // What is claimed here follows how this deployment is set up.
  const realAi = process.env.AI_REVIEWER === "bedrock";
  const realDeploy = deployMode() === "amplify";
  const working = ["checks", ...(realAi ? ["ai"] : []), "approval", "audit", "operations", "languages"] as const;
  const next = [...(realDeploy ? [] : ["deploy"]), ...(realAi ? [] : ["ai"]), "agents"] as const;
  const flows = t.raw("arch.flows") as { title: string; steps: string[] }[];
  const architecture: ArchitectureText = {
    diagram: t("arch.diagram"),
    play: t("arch.play"),
    pause: t("arch.pause"),
    legend: t("arch.legend"),
    group: t("arch.group"),
    groupText: t("arch.groupText"),
    nodes: t.raw("arch.nodes"),
    flows: flows.map((f) => ({ ...f, counters: f.steps.map((_, i) => t("arch.step", { flow: f.title, step: i + 1, total: f.steps.length })) })),
  };

  const visual = {
    review: (
      <ul className="space-y-3">
        {([
          ["secret.title", "lib/config.ts", 3, 'accessKeyId: "AKIA••••••••••••••••"'],
          ["sqlInjection.title", "app/api/employees/route.ts", 9, "where department = '${department}'"],
          ["authMissing.title", "app/api/export/route.ts", 1, "export async function POST(request: Request) {"],
        ] as const).map(([key, file, line, code], i) => (
          <li key={key} className="row overflow-hidden rounded-xl border border-line bg-white" style={order(i)}>
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 px-4 pt-3 font-semibold">
              <SeverityPill severity="critical" /> {finding(key, { kind: "aws_access_key" })}
            </p>
            <p className="px-4 pt-1 pb-3 font-mono text-xs break-all text-soft">{file}:{line}</p>
            <code className="flex gap-4 bg-stop-bg px-4 py-2 font-mono text-[13px] break-all"><span className="text-soft select-none">{line}</span>{code}</code>
          </li>
        ))}
      </ul>
    ),
    approve: (
      <ol className="flex h-full flex-col">
        {LOG.map(({ entry, hash, who }, i) => (
          <li key={hash} className="row relative flex items-start gap-4 pb-4 not-last:grow last:pb-0" style={order(i)}>
            {i < LOG.length - 1 && <span aria-hidden className="absolute top-9 bottom-0 left-[17px] w-0.5 bg-main/30" />}
            <span className={`flex size-9 shrink-0 items-center justify-center rounded-full ${entry === 2 ? "bg-stop-bg text-stop" : entry === 3 ? "bg-go-bg text-go" : "bg-main-soft text-main"}`}>
              {entry === 2 ? <X aria-hidden size={18} /> : entry === 3 ? <Check aria-hidden size={18} /> : <Link2 aria-hidden size={18} />}
            </span>
            <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-4 rounded-xl border border-line bg-white px-4 py-2.5">
              <p><strong>{(t.raw("features.approve.log") as string[])[entry]}</strong> <span className="text-sm text-soft">{who}</span></p>
              <p className="font-mono text-xs text-soft">{i > 0 && <>{LOG[i - 1].hash} <span aria-hidden>→</span> </>}<span className="font-semibold text-main">{hash}</span></p>
            </div>
          </li>
        ))}
      </ol>
    ),
    deploy: (
      <ol className="flex h-full flex-col">
        {(t.raw("features.deploy.checks") as string[]).map((check, i, all) => (
          <li key={check} className="row relative flex items-start gap-4 pb-3 not-last:grow last:pb-0" style={order(i)}>
            {i < all.length - 1 && <span aria-hidden className="absolute top-8 bottom-0 left-[15px] w-0.5 bg-go/30" />}
            <span className="mt-1 flex size-8 shrink-0 items-center justify-center rounded-full bg-go-bg text-go"><Check aria-hidden size={17} strokeWidth={2.5} /></span>
            <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-4 rounded-xl border border-line bg-white px-4 py-2">
              <strong>{check}</strong>
              {i === 1 && <span className="font-mono text-xs text-soft">SHA-256 c4ac0b2eff6c = c4ac0b2eff6c</span>}
            </div>
          </li>
        ))}
      </ol>
    ),
  };
  const stages: StageTab[] = (["review", "approve", "deploy"] as const).map((stage) => ({
    stage,
    title: t(`features.${stage}.title`),
    tag: stage === "deploy" && !realDeploy ? <StubTag simulated /> : undefined,
    text: t(`features.${stage}.text`),
    panel: (
      <div className="grid gap-8 md:h-full md:grid-cols-[5fr_7fr] lg:gap-14">
        <ul className="self-center space-y-5 lg:space-y-7">
          {(t.raw(`features.${stage}.subs`) as Sub[]).map(({ title, text }, i) => (
            <li key={title} className="row flex gap-4" style={order(i)}>
              <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-main-soft font-bold text-main">{i + 1}</span>
              <div>
                <p className="flex flex-wrap items-center gap-2 text-lg font-bold break-keep lg:text-xl">
                  {title} {stage === "review" && i === 1 && !realAi && <StubTag />}
                </p>
                <p className="mt-1 text-soft break-keep">{text}</p>
              </div>
            </li>
          ))}
        </ul>
        <div className="min-w-0 rounded-xl bg-paper p-3 sm:p-5">{visual[stage]}</div>
      </div>
    ),
  }));

  const links = (["features", "example", "architecture", "status"] as const).map((id) => (
    <a key={id} href={`#${id}`} className="py-2 hover:text-main">{t(`nav.${id}`)}</a>
  ));

  return (
    <div className={styles.home} id="top">
      <header className="sticky top-0 z-20 border-b border-line bg-white">
        <div className={`${wide} flex h-16 items-center justify-between gap-2 md:h-18`}>
          <a href="#top" className="flex shrink-0 items-center gap-1.5 text-xl font-extrabold tracking-[-.045em] sm:text-2xl">
            <GateMark /> Vibe Gate
          </a>
          <nav className="hidden gap-7 text-[15px] font-semibold text-soft lg:flex xl:gap-10">
            {links}
          </nav>
          <div className="flex items-center gap-2 sm:gap-6">
            <div className="hidden sm:block"><LanguageSwitch /></div>
            <Link href={portal} className="btn-primary rounded-lg px-3 py-2 sm:px-5 sm:py-2.5 sm:text-[15px]">
              {t(signedIn ? "open" : "signIn")}
            </Link>
            <HomeMenu>{links}</HomeMenu>
          </div>
        </div>
      </header>

      <main>
        <section className={`${wide} grid items-center gap-9 py-12 md:grid-cols-[1.06fr_1fr] md:gap-5 md:py-20 lg:py-24`}>
          <div className="text-center md:text-left">
            <p className="inline-flex items-center gap-2 rounded-full bg-main-soft px-3.5 py-1.5 text-sm font-semibold text-main">
              <Trophy aria-hidden size={16} />{t("badge")}
            </p>
            <h1 className={`${styles.headline} mt-5`}>
              {t("headline.first")}<br />
              <span className="text-main">{t("headline.accent")}</span>{" "}{t("headline.second")}
            </h1>
            <p className="mx-auto mt-5 max-w-[26em] text-base leading-[1.7] text-balance text-soft md:mx-0 lg:text-lg">{t("intro")}</p>
            <div className="mt-8 flex flex-wrap justify-center gap-2.5 md:justify-start lg:gap-3">
              <Link href={signedIn ? portal : "/demo"} className="btn-primary group gap-2 rounded-[10px] px-3.5 py-3.5 text-[15px] max-[350px]:px-2 max-[350px]:text-sm lg:gap-3 lg:px-7 lg:text-base">
                {signedIn ? t("open") : demo("open")}
                <ArrowRight aria-hidden size={19} className="motion-safe:transition-transform group-hover:translate-x-1" />
              </Link>
              <a href="#example" className="btn-quiet gap-2 rounded-[10px] border-[#d7d6e0] px-3.5 py-3 text-[15px] max-[350px]:px-2 max-[350px]:text-sm lg:px-6 lg:text-base">
                <CirclePlay aria-hidden size={19} />{t("see")}
              </a>
            </div>
          </div>
          <HeroArt pause={t("motion.pause")} play={t("motion.play")} prompts={t.raw("motion.prompts") as string[]} />
        </section>

        <section id="features" className="bg-paper">
          <h2 className="sr-only">{t("features.title")}</h2>
          <div className={`${wide} py-10 md:py-16`}>
            <StageTabs label={t("features.title")} tabs={stages} />
          </div>
        </section>

        <section id="example" className={`${wide} py-16 lg:py-24`}>
          <ReviewExample
            title={t("journey.title")}
            caption={t("journey.caption")}
            risk={t("journey.risk")}
            before={{ label: t("journey.before"), decision: t("journey.rejected"), description: t("journey.beforeText") }}
            after={{ label: t("journey.after"), decision: t("journey.approved"), description: t("journey.afterText") }}
          />
          <Link href="/demo" className="btn-quiet mt-6 gap-2 rounded-lg">
            <CirclePlay aria-hidden size={17} />{demo("open")}
          </Link>
          <details className="group mt-12 border-y border-line">
            <summary className="flex items-center justify-between gap-4 py-6 text-lg font-bold hover:text-main sm:text-xl">
              {t("why.title")} <ChevronDown aria-hidden className="shrink-0 group-open:rotate-180" />
            </summary>
            <p className="max-w-prose text-soft">{t("why.text")}</p>
            <table className="my-7 block w-full text-left sm:table">
              <thead className="sr-only sm:not-sr-only">
                <tr className="text-sm text-soft">
                  <th scope="col" className="w-1/2 pr-8 pb-3 font-medium">{t("why.without")}</th>
                  <th scope="col" className="w-1/2 pb-3 font-medium">{t("why.with")}</th>
                </tr>
              </thead>
              <tbody className="block sm:table-row-group">
                {(t.raw("why.rows") as { before: string; after: string }[]).map(({ before, after }) => (
                  <tr key={before} className="block border-t border-line py-5 sm:table-row sm:py-0">
                    <td className="block text-soft break-keep sm:table-cell sm:py-5 sm:pr-8 sm:align-top">
                      <span className="flex gap-3">
                        <X aria-hidden size={20} strokeWidth={2.5} className="mt-0.5 shrink-0 text-soft" />
                        {before}
                      </span>
                    </td>
                    <td className="mt-3 block text-lg font-bold break-keep sm:mt-0 sm:table-cell sm:py-5 sm:align-top">
                      <span className="flex gap-3">
                        <Check aria-hidden size={22} strokeWidth={3} className="mt-0.5 shrink-0 text-main" />
                        {after}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
          <details className="group border-b border-line">
            <summary className="flex items-center justify-between gap-4 py-6 text-lg font-bold hover:text-main sm:text-xl">
              {t("features.more")} <ChevronDown aria-hidden className="shrink-0 group-open:rotate-180" />
            </summary>
            <ul className="pb-8 pt-3 grid gap-x-8 gap-y-7 sm:grid-cols-2 lg:grid-cols-4">
              {(t.raw("features.subs") as Sub[]).map(({ title, text }, i) => {
                const Icon = SUB_ICON[i];
                const planned = Icon === Bot;
                return (
                  <li key={title} className="flex gap-3">
                    <Icon aria-hidden size={20} className={`mt-0.5 shrink-0 ${planned ? "text-disabled" : "text-main"}`} />
                    <div>
                      <p className="font-bold break-keep">
                        {title}
                        {planned && <span className="ml-2 inline-block rounded border border-dashed border-soft px-1.5 text-xs leading-5 font-medium whitespace-nowrap text-soft">{t("features.planned")}</span>}
                      </p>
                      <p className="mt-0.5 text-sm text-soft break-keep">{text}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </details>
        </section>

        <section id="architecture" className="bg-paper">
          <div className={`${wide} py-16 lg:py-24`}>
            <h2 className={heading}>{t("arch.title")}</h2>
            <p className="mt-5 mb-10 max-w-prose text-lg text-soft break-keep">{t("arch.text")}</p>
            <Architecture text={architecture} dashed={[...(realAi ? [] : (["bedrock"] as const)), ...(realDeploy ? [] : (["deployer", "app"] as const))]} />
          </div>
        </section>

        <section id="status">
          <div className={`${wide} py-16 lg:py-20`}>
            <h2 className={heading}>{t("status.title")}</h2>
            <div className="mt-8 grid gap-10 lg:grid-cols-2">
              <div>
                <h3 className="font-bold">{t("status.now")}</h3>
                <ul className="mt-4 space-y-3">
                  {working.map((item) => (
                    <li key={item} className="flex gap-3">
                      <Check aria-hidden size={18} strokeWidth={2.5} className="mt-1 shrink-0 text-go" />
                      <span className="break-keep">{t(`status.${item as "checks"}`)}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="font-bold">{t("status.next")}</h3>
                <ul className="mt-4 space-y-3">
                  {next.map((item) => (
                    <li key={item} className="flex gap-3">
                      <Clock aria-hidden size={18} strokeWidth={2} className="mt-1 shrink-0 text-hold" />
                      <span className="break-keep">{t(`status.next_${item as "deploy"}`)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className={`${wide} flex flex-wrap items-center justify-between gap-4 py-8 text-sm text-soft`}>
          <a href="#top" className="flex items-center gap-1.5 text-xl font-bold tracking-tight text-ink"><GateMark /> Vibe Gate</a>
          <div className="sm:text-right">
            <p>{t("hackathon")}</p>
            <p>{t("footer")}</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
