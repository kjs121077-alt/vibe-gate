"use client";

import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { StageArt, type Stage } from "./home-art";
import styles from "./stage-tabs.module.css";

export type StageTab = { stage: Stage; title: string; tag?: ReactNode; text: string; panel: ReactNode };

/** Three cards, one of them open. Its details fill the width below. */
export function StageTabs({ label, tabs }: { label: string; tabs: StageTab[] }) {
  const [open, setOpen] = useState(0);
  const list = useRef<HTMLDivElement>(null);

  function move(event: KeyboardEvent) {
    const to = { ArrowRight: (open + 1) % tabs.length, ArrowLeft: (open + tabs.length - 1) % tabs.length, Home: 0, End: tabs.length - 1 }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    setOpen(to);
    list.current?.querySelectorAll<HTMLElement>("[role=tab]")[to].focus();
  }

  return (
    <>
      <div ref={list} role="tablist" aria-label={label} onKeyDown={move} className="grid grid-cols-3 gap-2 sm:gap-4 md:gap-12 lg:gap-16">
        {tabs.map(({ stage, title, tag, text }, i) => (
          <div key={stage} role="presentation" className="relative">
            <button
              type="button"
              role="tab"
              id={`stage-${stage}`}
              aria-controls={`stage-${stage}-panel`}
              aria-selected={open === i}
              tabIndex={open === i ? 0 : -1}
              onClick={() => setOpen(i)}
              className={`${styles.card} relative flex size-full flex-col items-center rounded-2xl border-2 px-2 py-5 text-center md:px-5 md:py-7 ${open === i ? "border-main bg-main-soft" : "border-line bg-white hover:border-main/50"}`}
            >
              <StageArt stage={stage} />
              <span className="mt-3 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[15px] leading-snug font-bold tracking-tight break-keep sm:text-xl md:mt-4 lg:text-2xl">
                {title} {tag}
              </span>
              <span className="mt-2 hidden max-w-[20em] text-[15px] leading-relaxed text-balance text-soft md:block lg:text-base">{text}</span>
            </button>
            {open === i && <span aria-hidden className="absolute -bottom-[34px] left-1/2 z-10 size-5 -translate-x-1/2 rotate-45 rounded-tl-sm border-t-2 border-l-2 border-main bg-white" />}
            {i < tabs.length - 1 && (
              <svg aria-hidden viewBox="0 0 48 12" className="pointer-events-none absolute top-1/2 left-full hidden w-12 -translate-y-1/2 md:block lg:w-16" fill="none" stroke="#9d86d6" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M6 6H40" strokeDasharray="4 6" className={styles.dashes} />
                <path d="m36 1 6 5-6 5" className={styles.head} />
              </svg>
            )}
          </div>
        ))}
      </div>
      {/* All panels share one cell, so the page does not jump between them. */}
      <div className="mt-6 grid">
        {tabs.map(({ stage, text, panel }, i) => (
          <div
            key={stage}
            role="tabpanel"
            id={`stage-${stage}-panel`}
            aria-labelledby={`stage-${stage}`}
            className={`col-start-1 row-start-1 min-w-0 rounded-2xl border-2 border-main bg-white p-5 sm:p-8 lg:p-10 ${open === i ? styles.open : "hidden md:invisible md:block"}`}
          >
            <p className="mb-6 text-soft md:hidden">{text}</p>
            {panel}
          </div>
        ))}
      </div>
    </>
  );
}
