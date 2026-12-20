"use client";

import { Pause, Play } from "lucide-react";
import Image from "next/image";
import { useState, type CSSProperties } from "react";
import styles from "./hero-art.module.css";

const INK = "#131316";
const PURPLE = "#7847e6";
const LILAC = "#d7c4ff";

/** The code the AI writes for each request, as [colour, width] per line. The lower ones stay clear of the shield. */
const CODE: [string, number][][] = [
  [[PURPLE, 430], [INK, 260], [LILAC, 270], [PURPLE, 190], [INK, 250], [LILAC, 130]],
  [[INK, 340], [LILAC, 270], [PURPLE, 220], [INK, 265], [LILAC, 170], [PURPLE, 235]],
];
/** Seconds one request stays up, when its first line of code comes, and from line to line. */
const SCREEN = 8;
const ANSWER = 2.5;
const LINE = 0.32;
/** The four-point star that stands for AI, around 0,0. */
const SPARK = "M0-30Q4-4 30 0Q4 4 0 30Q-4 4-30 0Q-4-4 0-30Z";

/**
 * The hero drawing: someone asks in plain words, AI writes the code, the gate approves it. The still parts are an image with everything that moves left out; those parts
 * are drawn here at the same coordinates. Without animation it is the complete, finished picture.
 */
export function HeroArt({ pause, play, prompts }: { pause: string; play: string; prompts: string[] }) {
  const [paused, setPaused] = useState(false);
  const Icon = paused ? Play : Pause;
  return (
    <div className={`${styles.art} ${paused ? styles.paused : ""} relative mx-auto w-full max-w-[34rem] md:mr-0`}>
      <Image src="/hero-developer.webp" width={1536} height={1024} alt="" preload unoptimized className="h-auto w-full" />
      <svg aria-hidden viewBox="0 0 1536 1024" className="absolute inset-0 size-full" fill="none" stroke={INK} strokeWidth="8" strokeLinecap="round" strokeLinejoin="round">
        <g className={styles.plane}>
          <path className={styles.trail} d="M183 349C206 284 262 264 318 253C362 244 402 232 422 206C444 176 432 144 400 144C368 144 358 176 374 203C392 234 432 244 468 241C504 237 532 218 553 197" strokeDasharray="13 17" />
          <g className={styles.glide}>
            <path fill={PURPLE} strokeWidth="7" d="M739 44 516 98l50 33-1 53 37-21 35 26Z M739 44 566 131 M739 44 583 143l54 46 M583 143l-18 41 M583 143l19 20" />
          </g>
          <rect x="500" y="20" width="260" height="190" fill="transparent" stroke="none" />
        </g>
        {["M231 145q3 25 27 28q-24 3-27 28q-3-25-27-28q24-3 27-28Z", "M681 263q3 24 26 27q-23 3-26 27q-3-24-26-27q23-3 26-27Z"].map((d) => (
          <path key={d} d={d} strokeWidth="7" className={styles.sparkle} />
        ))}

        <rect x="770" y="170" width="632" height="471" rx="46" fill="white" />
        <path d="M773 250H1399" />
        {[832, 880, 928].map((x) => <circle key={x} cx={x} cy="211" r="14" fill={PURPLE} stroke="none" />)}
        <rect x="1262" y="188" width="112" height="46" rx="23" fill={LILAC} stroke="none" />
        <path transform="translate(1293 211) scale(.5)" d={SPARK} fill={PURPLE} stroke="none" />
        <text x="1314" y="222" fontSize="32" fontWeight="800" fill={PURPLE} stroke="none">AI</text>
        {CODE.map((code, s) => {
          const from = (seconds: number) => ({ animationDelay: `${(s * SCREEN + seconds).toFixed(2)}s` });
          return (
            <g key={s} stroke="none" className={`${styles.screen} ${s ? styles.second : ""}`} style={from(0)}>
              <path fill={LILAC} d="M858 268H1354Q1378 268 1378 292V328L1362 336H858Q834 336 834 312V292Q834 268 858 268Z" />
              <text x="858" y="315" fontSize="35" fontWeight="650" fill={INK}>{prompts[s]}</text>
              <rect x="846" y="272" width="516" height="60" rx="18" fill={LILAC} className={styles.cover} style={from(0)} />
              <g transform="translate(823 382)"><path d={SPARK} fill={PURPLE} className={styles.spark} /></g>
              {[0, 1, 2].map((i) => <circle key={i} cx={882 + i * 34} cy="382" r="9" fill={PURPLE} className={styles.dot} style={from(i * 0.12)} />)}
              {code.map(([fill, width], i) => {
                const y = 371 + i * 42;
                const style = { "--w": `${width}px`, ...from(ANSWER + i * LINE) } as CSSProperties;
                return (
                  <g key={i}>
                    <rect x="872" y={y} width={width} height="21" rx="10.5" fill={fill} className={styles.line} style={style} />
                    <rect x="880" y={y - 6} width="6" height="33" rx="3" fill={INK} className={styles.caret} style={style} />
                  </g>
                );
              })}
            </g>
          );
        })}
        <g className={styles.shield}>
          <path className={styles.plate} stroke="none" fill={PURPLE} d="M1286 442C1325 470 1370 484 1411 485Q1418 486 1418 495C1419 610 1395 675 1286 725C1177 675 1153 610 1155 495Q1155 488 1163 487C1205 482 1250 468 1286 442Z" />
          <path className={styles.tick} pathLength="1" d="m1231 581 39 39 78-80" stroke="white" strokeWidth="24" />
        </g>

        <g className={styles.plant}>
          <rect x="1190" y="710" width="280" height="275" fill="transparent" stroke="none" />
          <g className={styles.leaf}><path d="M1292 850Q1305 868 1306 888" /><path fill={INK} d="M1207 777C1252 776 1300 800 1294 851C1250 853 1234 815 1207 777Z" strokeWidth="5" /></g>
          <g className={styles.leaf}><path d="M1329 809Q1312 850 1313 888" /><path fill={INK} d="M1409 725C1360 736 1312 765 1328 810C1378 815 1400 780 1409 725Z" strokeWidth="5" /></g>
          <g className={styles.leaf}><path d="M1344 851Q1326 868 1320 888" /><path fill={INK} d="M1450 821C1400 800 1355 805 1344 851C1385 872 1415 850 1450 821Z" strokeWidth="5" /></g>
          <path fill={LILAC} d="M1236 890H1385L1371 983H1250Z" />
        </g>

        <g transform="rotate(8 458.5 493)"><ellipse className={styles.eye} cx="458.5" cy="493" rx="8" ry="14" fill={INK} stroke="none" /></g>
        <g fill="white">
          <path className={styles.finger} d="M685 854C728 857 746 886 762 920Q766 940 752 940L700 890" />
          <path className={styles.finger} d="M683 876C722 886 727 898 751 935Q754 952 739 952Q730 950 720 936L706 914" />
          <path className={styles.finger} d="M668 900C703 908 702 918 718 941Q720 954 706 953C696 950 690 941 682 934" />
          <path fill="none" d="M634 867C655 858 672 854 685 854" />
          <path d="M682 934C662 930 655 929 651 932C640 941 632 949 622 954" />
        </g>
        {/* The laptop again, in front of the raised fingers. */}
        <path stroke="none" fill="white" d="M777 890 752 953H920V850H795Z" />
        <path d="M795 850 750 957H600" />
        <g transform="translate(944 838)"><path d={SPARK} fill={PURPLE} stroke="none" className={styles.spark} /></g>
        {/* The request, rising from the laptop to the window. */}
        <g stroke={PURPLE} strokeWidth="8">
          {["m-14-16-16 16 16 16m28-32 16 16-16 16m-9-40-12 48", SPARK, "M-8-20q-12 0-12 10t-9 10q9 0 9 10t12 10M8-20q12 0 12 10t9 10q-9 0-9 10t-12 10"].map((d, i) => (
            <g key={d} transform={`translate(${[905, 985, 1060][i]} 690)`}><path d={d} fill={d === SPARK ? PURPLE : undefined} stroke={d === SPARK ? "none" : undefined} className={styles.glyph} /></g>
          ))}
        </g>
      </svg>
      <button
        type="button"
        aria-label={paused ? play : pause}
        title={paused ? play : pause}
        onClick={() => setPaused(!paused)}
        className="absolute right-0 bottom-0 flex size-9 translate-y-full items-center justify-center rounded-full text-soft hover:bg-main-soft hover:text-main motion-reduce:hidden"
      >
        <Icon aria-hidden size={16} />
      </button>
    </div>
  );
}
