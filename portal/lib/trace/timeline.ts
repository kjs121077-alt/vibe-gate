interface Timed {
  started_at: string;
  ended_at: string | null;
}

/** Places each step on the run's own time, in percent. A run that has not ended lasts until its last sign of life. */
export function timeline<S extends Timed>(run: Timed, spans: S[]) {
  const start = Date.parse(run.started_at);
  const signs = spans.flatMap((s) => [s.started_at, s.ended_at]).flatMap((at) => (at ? [Date.parse(at)] : []));
  const end = Math.max(start, run.ended_at ? Date.parse(run.ended_at) : 0, ...signs);
  const total = end - start;
  const percent = (ms: number) => (total === 0 ? 0 : (ms / total) * 100);

  let covered = 0;
  let until = start;
  const steps = spans.map((s) => {
    // The portal and the database each have a clock, so a step can seem to start just before its run.
    const from = Math.max(start, Date.parse(s.started_at));
    const to = Math.max(from, s.ended_at ? Date.parse(s.ended_at) : end);
    covered += Math.max(0, to - Math.max(from, until));
    until = Math.max(until, to);
    return { ...s, ms: to - from, offset: from - start, left: percent(from - start), width: percent(to - from) };
  });
  return { steps, total, /** Time in which no step ran: waiting, or stopped until somebody continued it. */ between: total - covered };
}
