export function GateMark() {
  return (
    <svg aria-hidden width="34" height="36" viewBox="0 0 34 36" fill="none">
      <path d="M17 1 32 6v10c0 8-6 14-15 19C8 30 2 24 2 16V6z" fill="var(--color-main)" />
      <path d="m8 12 8.5 13L27 9l-5 1.6-5.5 8-3.7-5.2z" fill="white" />
    </svg>
  );
}

export type Stage = "review" | "approve" | "deploy";

// Small, two-colour drawings in the same palette as the hero. StageTabs moves the named parts.
export function StageArt({ stage }: { stage: Stage }) {
  const lilac = "#d9c8ff";
  const purple = "#7647eb";
  return (
    <svg aria-hidden className="size-16 shrink-0 overflow-visible md:size-[84px]" viewBox="0 0 80 80" fill="white" stroke="#19181f" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      {stage === "review" && (
        <>
          <rect x="5" y="11" width="58" height="48" rx="6" />
          <path d="M5 24h58v-7a6 6 0 0 0-6-6H11a6 6 0 0 0-6 6Z" fill={lilac} />
          <path d="M13 18h.5m6 0h.5m6 0h.5" strokeWidth="3" />
          <path d="m21 34-6 6 6 6m12-12 6 6-6 6m-4-15-5 18" fill="none" />
          <g className="lens">
            <path d="m60 57 11 11" strokeWidth="9" />
            <path d="m60 57 11 11" stroke={purple} strokeWidth="4.5" />
            <circle cx="52" cy="49" r="15" fill={lilac} />
            <path d="M44 49q0-7 7-8" fill="none" stroke="white" strokeWidth="3" />
          </g>
        </>
      )}
      {stage === "approve" && (
        <>
          <rect x="13" y="12" width="47" height="57" rx="6" />
          <rect x="25" y="7" width="23" height="11" rx="3" fill={lilac} />
          <circle cx="36" cy="34" r="7" fill={lilac} />
          <path d="M22 55q1-11 14-11t14 11v2H22Z" fill={lilac} />
          <g className="stamp">
            <circle cx="57" cy="55" r="15" fill={purple} />
            <path d="m50 55 5 5 9-10" stroke="white" strokeWidth="3.5" fill="none" />
          </g>
        </>
      )}
      {stage === "deploy" && (
        <>
          <path d="M23 57a17 17 0 0 1-1-34 20 20 0 0 1 38 6 14 14 0 0 1 0 28Z" fill={lilac} />
          <path className="lift" d="M34 69V45H24l16-16 16 16H46v24Z" fill={purple} />
          <path d="M64 7v12m-6-6h12M10 12v7m-3.5-3.5h7" />
        </>
      )}
    </svg>
  );
}
