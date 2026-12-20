"use client";

import { useState } from "react";

export function CopyButton({ text, label, done, failed, quiet = false }: { text: string; label: string; done: string; failed: string; quiet?: boolean }) {
  const [result, setResult] = useState<"done" | "failed" | null>(null);
  const copy = async () => {
    setResult(await navigator.clipboard.writeText(text).then(() => "done" as const, () => "failed" as const));
    setTimeout(() => setResult(null), 4000);
  };
  return (
    <div className="flex items-center gap-3">
      <span role="status" className={`text-sm ${result === "failed" ? "text-stop" : "text-go"}`}>
        {result === "done" ? done : result === "failed" ? failed : ""}
      </span>
      <button type="button" onClick={copy} className={quiet ? "btn-quiet" : "btn-primary"}>
        {label}
      </button>
    </div>
  );
}
