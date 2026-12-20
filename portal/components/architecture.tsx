"use client";

import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import styles from "./architecture.module.css";

type NodeId = "dev" | "reviewer" | "operator" | "server" | "signin" | "rules" | "db" | "bedrock" | "deployer" | "app";
type EdgeId = "devServer" | "reviewerServer" | "operatorServer" | "serverSignin" | "serverRules" | "serverDb" | "serverBedrock" | "serverDeployer" | "deployerDb" | "deployerApp";
type Box = [x: number, y: number, width: number, height: number];
type Point = [x: number, y: number];
/** A line followed in a step. "-" in front means against the way it is drawn. */
type Hop = EdgeId | `-${EdgeId}`;
type Step = { nodes: NodeId[]; edges: Hop[] };
type Layout = { size: Point; group: Box; nodes: Record<NodeId, Box>; edges: Record<EdgeId, Point[]> };

export interface ArchitectureText {
  diagram: string;
  play: string;
  pause: string;
  legend: string;
  group: string;
  groupText: string;
  nodes: Record<NodeId, [title: string, detail: string]>;
  flows: { title: string; steps: string[]; counters: string[] }[];
}

/** AWS Architecture Icons, shown as AWS made them: never recoloured. See public/aws/README.md. */
const AWS_ICON: Record<NodeId, string> = { server: "server", signin: "signed-in-user", deployer: "lambda", dev: "user", reviewer: "user", operator: "user", rules: "shield", db: "database", bedrock: "bedrock", app: "amplify" };

/** People on the left, what Amplify runs in the middle, what it calls on the right. */
const WIDE: Layout = {
  size: [1104, 560],
  group: [264, 20, 464, 520],
  nodes: {
    dev: [8, 112, 190, 76],
    reviewer: [8, 266, 190, 76],
    operator: [8, 420, 190, 76],
    server: [288, 112, 136, 384],
    signin: [500, 112, 204, 76],
    rules: [500, 266, 204, 76],
    db: [500, 420, 204, 76],
    bedrock: [876, 112, 220, 76],
    deployer: [876, 266, 220, 76],
    app: [876, 420, 220, 76],
  },
  edges: {
    devServer: [[198, 150], [288, 150]],
    reviewerServer: [[198, 304], [288, 304]],
    operatorServer: [[198, 458], [288, 458]],
    serverSignin: [[424, 150], [500, 150]],
    serverRules: [[424, 304], [500, 304]],
    serverDb: [[424, 458], [500, 458]],
    serverBedrock: [[424, 227], [802, 227], [802, 150], [876, 150]],
    serverDeployer: [[424, 381], [776, 381], [776, 290], [876, 290]],
    deployerDb: [[876, 322], [826, 322], [826, 458], [704, 458]],
    deployerApp: [[986, 342], [986, 420]],
  },
};

/** The same, from top to bottom, for a narrow screen. */
const TALL: Layout = {
  size: [360, 516],
  group: [4, 108, 352, 252],
  nodes: {
    dev: [4, 4, 112, 68],
    reviewer: [124, 4, 112, 68],
    operator: [244, 4, 112, 68],
    server: [20, 124, 320, 52],
    signin: [20, 256, 96, 68],
    rules: [132, 256, 96, 68],
    db: [244, 256, 96, 68],
    bedrock: [4, 440, 112, 68],
    deployer: [124, 440, 112, 68],
    app: [244, 440, 112, 68],
  },
  edges: {
    devServer: [[60, 72], [60, 124]],
    reviewerServer: [[180, 72], [180, 124]],
    operatorServer: [[300, 72], [300, 124]],
    serverSignin: [[68, 176], [68, 256]],
    serverRules: [[180, 176], [180, 256]],
    serverDb: [[292, 176], [292, 256]],
    serverBedrock: [[124, 176], [124, 392], [60, 392], [60, 440]],
    serverDeployer: [[236, 176], [236, 384], [160, 384], [160, 440]],
    deployerDb: [[208, 440], [208, 412], [292, 412], [292, 324]],
    deployerApp: [[236, 474], [244, 474]],
  },
};

/** What lights up at each step, in the order of the texts. Boxes and lines are listed in the order the work passes them. */
const FLOWS: Step[][] = [
  [
    { nodes: ["dev", "server", "signin"], edges: ["devServer", "serverSignin"] },
    { nodes: ["server", "db"], edges: ["serverDb"] },
    { nodes: ["server", "rules"], edges: ["serverRules"] },
    { nodes: ["server", "bedrock"], edges: ["serverBedrock"] },
    { nodes: ["db", "server", "dev"], edges: ["-serverDb", "-devServer"] },
  ],
  [
    { nodes: ["reviewer", "server"], edges: ["reviewerServer"] },
    { nodes: ["reviewer", "server", "db"], edges: ["reviewerServer", "serverDb"] },
    { nodes: ["server", "deployer"], edges: ["serverDeployer"] },
    { nodes: ["deployer", "db"], edges: ["deployerDb"] },
    { nodes: ["deployer", "app"], edges: ["deployerApp"] },
  ],
  [
    { nodes: ["server", "db"], edges: ["serverDb"] },
    { nodes: ["operator", "server", "signin"], edges: ["operatorServer", "serverSignin"] },
    { nodes: ["db", "server"], edges: ["-serverDb"] },
    { nodes: ["server", "operator"], edges: ["-operatorServer"] },
  ],
];
const STEP_MS = 4500;

export function Architecture({ text, dashed }: { text: ArchitectureText; dashed: NodeId[] }) {
  const [flow, setFlow] = useState(0);
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  // Starts by itself the first time it is seen, unless the reader asked for less motion.
  useEffect(() => {
    if (!root.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const seen = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      setPlaying(true);
      seen.disconnect();
    }, { rootMargin: "-30% 0px" });
    seen.observe(root.current);
    return () => seen.disconnect();
  }, []);

  useEffect(() => {
    if (!playing) return;
    const next = setTimeout(() => setStep((step + 1) % FLOWS[flow].length), STEP_MS);
    return () => clearTimeout(next);
  }, [playing, flow, step]);

  const now = FLOWS[flow][step];
  const PlayIcon = playing ? Pause : Play;
  return (
    <div ref={root}>
      <div className="rounded-lg border border-line bg-panel p-3 sm:p-6">
        <Diagram layout={WIDE} text={text} now={now} at={`${flow}-${step}`} dashed={dashed} className="hidden lg:block" />
        <Diagram layout={TALL} text={text} now={now} at={`${flow}-${step}`} dashed={dashed} tall className="mx-auto max-w-md lg:hidden" />
        <p className="mt-4 flex items-center gap-2 text-sm text-soft">
          <span aria-hidden className="w-6 shrink-0 border-t-2 border-dashed border-control" />
          {text.legend}
        </p>
      </div>

      <div className="mt-4 flex items-start gap-4 rounded-lg bg-main-soft p-4 sm:px-6">
        <button type="button" onClick={() => setPlaying(!playing)} aria-label={playing ? text.pause : text.play} className="grid size-11 shrink-0 place-items-center rounded-full bg-main text-white hover:bg-main-hover">
          <PlayIcon aria-hidden size={18} fill="currentColor" />
        </button>
        {/* Two lines are kept free, so the page does not jump between steps. */}
        <div className="min-h-28 sm:min-h-19 lg:min-h-13">
          <p className="text-sm font-semibold text-main">{text.flows[flow].counters[step]}</p>
          <p className="mt-0.5 text-lg break-keep">{text.flows[flow].steps[step]}</p>
        </div>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        {text.flows.map(({ title, steps }, f) => (
          <div key={title} className={`rounded-lg border bg-panel p-3 ${f === flow ? "border-main" : "border-line"}`}>
            <button
              type="button"
              aria-pressed={f === flow}
              onClick={() => {
                setFlow(f);
                setStep(0);
                setPlaying(!window.matchMedia("(prefers-reduced-motion: reduce)").matches);
              }}
              className={`w-full rounded-md px-3 py-2.5 text-left font-bold ${f === flow ? "bg-main text-white" : "bg-main-soft text-main hover:bg-line"}`}
            >
              {title}
            </button>
            <ol className={`mt-2 ${f === flow ? "" : "hidden lg:block"}`}>
              {steps.map((line, s) => {
                const current = f === flow && s === step;
                return (
                  <li key={line}>
                    <button
                      type="button"
                      aria-current={current ? "step" : undefined}
                      onClick={() => {
                        setFlow(f);
                        setStep(s);
                        setPlaying(false);
                      }}
                      className={`flex w-full gap-3 rounded-md px-3 py-2 text-left text-sm break-keep ${current ? "bg-main-soft" : "text-soft hover:text-ink"}`}
                    >
                      <span className={`grid size-5 shrink-0 place-items-center rounded-full text-xs font-bold tabular-nums ${current ? "bg-main text-white" : "bg-paper"}`}>{s + 1}</span>
                      {line}
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>
        ))}
      </div>
    </div>
  );
}

function Diagram({ layout, text, now, at, dashed, tall = false, className }: { layout: Layout; text: ArchitectureText; now: Step; at: string; dashed: NodeId[]; tall?: boolean; className: string }) {
  const [gx, gy, gw, gh] = layout.group;
  const edges = Object.entries(layout.edges) as [EdgeId, Point[]][];
  const hops = now.edges.map((hop) => (hop.startsWith("-") ? { id: hop.slice(1) as EdgeId, back: true } : { id: hop as EdgeId, back: false }));
  const lit = (id: EdgeId) => hops.some((hop) => hop.id === id);
  const order = (i: number) => ({ "--i": i }) as CSSProperties;
  return (
    <svg viewBox={`0 0 ${layout.size.join(" ")}`} role="img" aria-label={text.diagram} className={`w-full ${className}`}>
      <rect x={gx} y={gy} width={gw} height={gh} rx={14} className="fill-paper stroke-main" strokeWidth={1.5} />
      {/* On a narrow screen the name is below, clear of the lines. */}
      <image href="/aws/amplify.svg" x={gx + (tall ? 10 : 16)} y={tall ? gy + gh - 28 : gy + 18} width={tall ? 20 : 40} height={tall ? 20 : 40} />
      <text x={gx + (tall ? 36 : 68)} y={tall ? gy + gh - 13 : gy + 34} className="fill-ink font-bold" fontSize={tall ? 12.5 : 19}>
        {text.group}
      </text>
      {!tall && (
        <text x={gx + 68} y={gy + 56} className="fill-soft" fontSize={13.5}>
          {text.groupText}
        </text>
      )}
      {edges.filter(([id]) => !lit(id)).map(([id, points]) => (
        <polyline key={id} points={points.join(" ")} fill="none" strokeLinejoin="round" className="stroke-control/60" strokeWidth={2} />
      ))}
      {/* Lit lines last, so that nothing covers them. The key starts them again at every step. */}
      {hops.map(({ id, back }, i) => {
        const points = (back ? [...layout.edges[id]].reverse() : layout.edges[id]).join(" ");
        return (
          <g key={`${at}-${id}`} style={order(i)} fill="none" strokeLinejoin="round" strokeLinecap="round">
            <polyline points={points} className="stroke-control/60" strokeWidth={2} />
            <polyline points={points} pathLength={1} className={`${styles.draw} stroke-main`} strokeWidth={tall ? 2.5 : 4} />
            <polyline points={points} className={`${styles.dots} stroke-panel`} strokeWidth={tall ? 1.5 : 2} strokeDasharray="0.1 13.9" />
          </g>
        );
      })}
      {(Object.entries(layout.nodes) as [NodeId, Box][]).map(([id, [x, y, w, h]]) => {
        const reached = now.nodes.indexOf(id);
        const on = reached >= 0;
        const [title, detail] = text.nodes[id];
        const stacked = tall ? id !== "server" : id === "server";
        const size = tall ? 26 : 38;
        const cx = x + w / 2;
        const cy = y + h / 2;
        const iconX = stacked ? cx : x + (tall ? 121 : 34);
        const iconY = stacked ? (tall ? y + 24 : cy - 34) : cy;
        return (
          <g key={id}>
            <rect x={x} y={y} width={w} height={h} rx={10} strokeWidth={on ? 2.5 : 1.5} strokeDasharray={dashed.includes(id) ? "5 4" : undefined} style={on ? order(reached) : undefined} className={`transition-[fill,stroke] duration-300 ${on ? `${styles.reached} fill-main-soft stroke-main` : "fill-panel stroke-control"}`} />
            <image href={`/aws/${AWS_ICON[id]}.svg`} width={size} height={size} x={iconX - size / 2} y={iconY - size / 2} />
            <text x={stacked ? cx : x + (tall ? 140 : 64)} y={stacked ? (tall ? y + 55 : cy + 6) : tall ? cy + 5 : cy - 3} textAnchor={stacked ? "middle" : "start"} fontSize={tall ? (id === "server" ? 14 : 12) : 16} className="fill-ink font-bold">
              {title}
            </text>
            {!tall && (
              <text x={stacked ? cx : x + 64} y={stacked ? cy + 26 : cy + 17} textAnchor={stacked ? "middle" : "start"} fontSize={12.5} className="fill-soft">
                {detail}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
