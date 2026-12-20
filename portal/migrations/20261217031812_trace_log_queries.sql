-- Traces are a log: written once, read newest first, and mostly counted. No log extension
-- (pg_partman, pg_cron, TimescaleDB) is on Amplify's allowlist, and pg_trgm cannot be used under
-- row level security, so this uses what Postgres has built in. Measured on 300,000 runs:
-- docs/evidence/07-traces-local.md.

-- 1. How long a run took, worked out once, so that "slower than" is a plain comparison.
alter table public.traces
  add column duration_ms bigint generated always as ((extract(epoch from (ended_at - started_at)) * 1000)::bigint) stored;

-- 2. The list reads newest first and continues from the last row it showed. The id settles ties.
drop index public.traces_started_at_idx;
create index traces_newest_idx on public.traces (started_at desc, id desc);
-- Few runs fail, so an index on only those stays small and finds them at once.
create index traces_not_ok_idx on public.traces (status, started_at desc, id desc) where status <> 'ok';

-- 3. Same access as before. Operators and reviewers see every trace, so for them the policy no
-- longer reads the whole traces table for each query on steps.
alter policy spans_select on public.spans
  using ((select private.member_role()) in ('operator', 'reviewer')
         or exists (select 1 from public.traces t where t.id = trace_id));

-- 4. The dashboard's numbers, counted here instead of in the portal, so no run is left out.
-- security invoker: the caller's own policies decide which rows are counted.
create function public.trace_stats(p_from timestamptz, p_bucket interval, p_app uuid default null) returns jsonb
language sql stable security invoker set search_path = '' as $$
  with runs as materialized (
    select t.id, t.kind, t.status, t.started_at, t.duration_ms, t.deployment_id
      from public.traces t
     where t.started_at >= p_from and t.kind in ('review', 'deployment') and (p_app is null or t.app_id = p_app)
  ),
  steps as materialized (
    select r.kind, s.name, s.status, s.attributes, extract(epoch from (s.ended_at - s.started_at)) * 1000 as ms
      from runs r join public.spans s on s.trace_id = r.id
  ),
  -- Below 20 values a 95th percentile is only the largest one, so it is called the maximum.
  finished as (
    select count(*) as n, case when count(*) >= 20 then percentile_disc(0.95) within group (order by duration_ms) else max(duration_ms) end as ms
      from runs where status in ('ok', 'error')
  ),
  ai as (
    select * from steps where name = 'ai_review' and attributes ->> 'ai_mode' is distinct from 'stub'
  )
  select jsonb_build_object(
    'reviews', (select count(*) from runs where kind = 'review'),
    'deployments', (select count(*) from runs where kind = 'deployment'),
    'simulated', (select count(*) from runs r join public.deployments d on d.id = r.deployment_id where d.mode = 'simulated'),
    'ok', (select count(*) from runs where status = 'ok'),
    'failed', (select count(*) from runs where status = 'error'),
    'slowest', (select case when n > 0 then jsonb_build_object('value', ms, 'isP95', n >= 20) end from finished),
    'ai', (select jsonb_build_object('modelCalls', count(*), 'cost', sum((attributes ->> 'estimated_cost_usd')::numeric),
                    'inputTokens', coalesce(sum((attributes ->> 'input_tokens')::bigint), 0), 'outputTokens', coalesce(sum((attributes ->> 'output_tokens')::bigint), 0)) from ai),
    'byTime', (select coalesce(jsonb_agg(b), '[]') from (
        select (extract(epoch from date_bin(p_bucket, started_at, p_from)) * 1000)::bigint as at, kind,
               count(*) filter (where status = 'ok') as ok, count(*) filter (where status = 'error') as failed,
               count(*) filter (where status not in ('ok', 'error')) as open,
               percentile_cont(0.5) within group (order by duration_ms) filter (where status in ('ok', 'error')) as median
          from runs group by 1, 2) b),
    'failedSteps', (select coalesce(jsonb_agg(f), '[]') from (
        select kind, name, count(*) as count, count(*) as value from steps where status = 'error' group by 1, 2 order by 3 desc, 2 limit 5) f),
    'slowSteps', (select coalesce(jsonb_agg(f), '[]') from (
        select kind, name, count(*) as count,
               case when count(*) >= 20 then percentile_disc(0.95) within group (order by ms) else max(ms) end as value
          from steps where status = 'ok' group by 1, 2 order by 4 desc, 2 limit 5) f)
  );
$$;
revoke execute on function public.trace_stats(timestamptz, interval, uuid) from public, anon;
grant execute on function public.trace_stats(timestamptz, interval, uuid) to authenticated;
