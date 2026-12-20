"use client";

import { CircleCheck, CircleX } from "lucide-react";
import { useState } from "react";

type Version = { label: string; decision: string; description: string };

export function ReviewExample({ title, caption, risk, before, after }: {
  title: string;
  caption: string;
  risk: string;
  before: Version;
  after: Version;
}) {
  const [fixed, setFixed] = useState(false);
  const { decision, description } = fixed ? after : before;
  const Icon = fixed ? CircleCheck : CircleX;
  return (
    <div className="grid items-center gap-8 md:grid-cols-[4fr_5fr] lg:gap-24">
      <div>
        <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">{title}</h2>
        <p className="mt-4 max-w-md text-base leading-relaxed text-soft sm:text-lg">{caption}</p>
        <div role="group" aria-label={title} className="mt-6 inline-flex rounded-lg bg-paper p-1">
          {[before, after].map(({ label }, i) => (
            <button
              key={label}
              type="button"
              aria-pressed={fixed === (i === 1)}
              className="rounded-md px-4 py-2 text-[15px] font-semibold text-soft hover:text-main aria-pressed:bg-main aria-pressed:text-white"
              onClick={() => setFixed(i === 1)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <div aria-live="polite" aria-atomic="true" className="rounded-2xl border border-line p-6 sm:p-8">
        <div className="flex items-center justify-between gap-4">
          <p className="text-sm font-semibold text-soft">{risk}</p>
          <p className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold ${fixed ? "bg-go-bg text-go" : "bg-stop-bg text-stop"}`}>
            <Icon aria-hidden size={16} /> {decision}
          </p>
        </div>
        <p className="text-lg font-medium text-soft"><strong className="mr-1 text-5xl tracking-tight text-ink">{fixed ? 0 : 100}</strong> / 100</p>
        <div className="my-5 h-2 overflow-hidden rounded-full bg-paper">
          <div className={`h-full origin-left bg-stop motion-safe:transition-transform motion-safe:duration-500 ${fixed ? "scale-x-0" : "scale-x-100"}`} />
        </div>
        <p className="min-h-[3lh] leading-relaxed text-soft lg:min-h-[2lh]">{description}</p>
      </div>
    </div>
  );
}
