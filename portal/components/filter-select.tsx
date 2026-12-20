"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

/** One filter that lives in the address. Changing it goes back to the first page. */
export function FilterSelect({ name, label, all, options }: { name: string; label: string; all?: string; options: { value: string; label: string }[] }) {
  const router = useRouter();
  const path = usePathname();
  const search = useSearchParams();
  return (
    <select
      aria-label={label}
      value={search.get(name) ?? ""}
      onChange={(event) => {
        const next = new URLSearchParams(search);
        next.delete("after");
        next.delete("id");
        if (event.target.value) next.set(name, event.target.value);
        else next.delete(name);
        router.push(next.size ? `${path}?${next}` : path, { scroll: false });
      }}
      className="field w-auto max-w-48 py-1.5 text-sm"
    >
      {all !== undefined && <option value="">{all}</option>}
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}
