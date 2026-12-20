import Link from "next/link";
/**
 * Charts drawn by hand from HTML and SVG. They are hidden from screen readers, because every
 * chart comes with the same values as a table.
 */
const PLOT = "relative h-36";

export interface Tick {
  label: string;
  /** The label under the axis. Long ranges name only some of them. */
  shown: boolean;
}

function Grid({ max, format }: { max: number; format: (value: number) => string }) {
  return [1, 0.5, 0].map((part) => (
    <div key={part} className="absolute inset-x-0 border-t border-line" style={{ top: `${(1 - part) * 100}%` }}>
      <span className="absolute right-full -translate-y-1/2 pr-2 text-xs whitespace-nowrap text-soft tabular-nums">{format(max * part)}</span>
    </div>
  ));
}

function Axis({ ticks }: { ticks: Tick[] }) {
  return (
    <div className="mt-1.5 flex">
      {ticks.map((tick) => (
        <span key={tick.label} className="relative h-4 min-w-0 flex-1">
          {tick.shown && <span className="absolute left-1/2 -translate-x-1/2 text-xs whitespace-nowrap text-soft tabular-nums">{tick.label}</span>}
        </span>
      ))}
    </div>
  );
}

function Tip({ index, count, title, lines }: { index: number; count: number; title: string; lines: string[] }) {
  const side = index < count / 3 ? "left-0" : index > (count * 2) / 3 ? "right-0" : "left-1/2 -translate-x-1/2";
  return (
    <span className={`pointer-events-none absolute bottom-full z-10 mb-1 hidden rounded-md bg-ink px-2.5 py-1.5 text-xs whitespace-nowrap text-white group-hover:block ${side}`}>
      <span className="block font-semibold">{title}</span>
      {lines.map((line) => (
        <span key={line} className="block">
          {line}
        </span>
      ))}
    </span>
  );
}

export function StackedColumns({ ticks, series, max, format, tips }: { ticks: Tick[]; series: { color: string; values: number[] }[]; max: number; format: (value: number) => string; tips: string[][] }) {
  return (
    <div aria-hidden className="pt-3 pl-8">
      <div className={PLOT}>
        <Grid max={max} format={format} />
        <div className="absolute inset-0 flex">
          {ticks.map((tick, i) => {
            const parts = series.filter((s) => s.values[i] > 0);
            return (
              <div key={tick.label} className="group relative flex min-w-0 flex-1 flex-col-reverse items-center gap-0.5 hover:bg-paper/70">
                {parts.map((s, p) => (
                  <span key={s.color} className={`w-3/5 max-w-5 ${s.color} ${p === parts.length - 1 ? "rounded-t" : ""}`} style={{ height: `${(s.values[i] / max) * 100}%` }} />
                ))}
                {parts.length > 0 && <Tip index={i} count={ticks.length} title={tick.label} lines={tips[i]} />}
              </div>
            );
          })}
        </div>
      </div>
      <Axis ticks={ticks} />
    </div>
  );
}

/** Joins only neighbouring points: a line across a gap would claim values nobody measured. */
export function Lines({ ticks, series, max, format, tips }: { ticks: Tick[]; series: { stroke: string; dot: string; values: (number | null)[] }[]; max: number; format: (value: number) => string; tips: string[][] }) {
  const x = (i: number) => ((i + 0.5) / ticks.length) * 100;
  const y = (value: number) => (1 - value / max) * 100;
  return (
    <div aria-hidden className="pt-3 pl-12">
      <div className={PLOT}>
        <Grid max={max} format={format} />
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
          {series.map((s) =>
            s.values.map((value, i) => {
              const next = s.values[i + 1];
              if (value === null || next === null || next === undefined) return null;
              return <line key={`${s.dot}${i}`} x1={x(i)} y1={y(value)} x2={x(i + 1)} y2={y(next)} className={s.stroke} strokeWidth={2} strokeLinecap="round" vectorEffect="non-scaling-stroke" />;
            }),
          )}
        </svg>
        {series.map((s) =>
          s.values.map((value, i) => value !== null && <span key={`${s.dot}${i}`} className={`absolute size-2 -translate-1/2 rounded-full ring-2 ring-panel ${s.dot}`} style={{ left: `${x(i)}%`, top: `${y(value)}%` }} />),
        )}
        <div className="absolute inset-0 flex">
          {ticks.map((tick, i) => (
            <div key={tick.label} className="group relative min-w-0 flex-1 border-x border-transparent">
              {tips[i].length > 0 && (
                <>
                  <span className="absolute inset-y-0 left-1/2 hidden border-l border-control group-hover:block" />
                  <Tip index={i} count={ticks.length} title={tick.label} lines={tips[i]} />
                </>
              )}
            </div>
          ))}
        </div>
      </div>
      <Axis ticks={ticks} />
    </div>
  );
}

/** Horizontal bars. Each shows its name and value as text, so it needs no second table. */
export function Bars({ rows, color }: { rows: { label: string; value: number; shown: string; href?: string }[]; color: string }) {
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <ul className="space-y-2.5 text-sm">
      {rows.map((row) => (
        <li key={row.label} className="grid grid-cols-[6rem_minmax(0,1fr)] sm:grid-cols-[9rem_minmax(0,1fr)] items-center gap-3">
          <span className="text-soft">{row.href ? <Link href={row.href} className="text-main underline-offset-2 hover:underline">{row.label}</Link> : row.label}</span>
          <span className="flex items-center gap-2">
            <span aria-hidden className={`h-2.5 min-w-1 rounded-r ${color}`} style={{ width: `calc((100% - 5.5rem) * ${row.value / max})` }} />
            <span className="font-semibold whitespace-nowrap tabular-nums">{row.shown}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
