interface Comparable {
  rule_id: string;
  file_path: string | null;
  title: string;
}

/** What changed between two versions. Lines are left out: a fix above a finding moves it without changing it. */
export function compareFindings(before: Comparable[], now: Comparable[]): { resolved: number; remaining: number; added: number } {
  const left = new Map<string, number>();
  const key = (f: Comparable) => JSON.stringify([f.rule_id, f.file_path, f.title]);
  for (const f of before) left.set(key(f), (left.get(key(f)) ?? 0) + 1);
  let remaining = 0;
  for (const f of now) {
    const count = left.get(key(f)) ?? 0;
    if (count === 0) continue;
    left.set(key(f), count - 1);
    remaining++;
  }
  return { resolved: before.length - remaining, remaining, added: now.length - remaining };
}
