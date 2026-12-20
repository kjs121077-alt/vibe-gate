-- 1. Operators run the system. They see steps, timings and failures, never source or findings.
alter table public.members drop constraint members_role_check;
alter table public.members add constraint members_role_check check (role in ('developer', 'reviewer', 'operator'));

-- 2. Text the system wrote, kept so it can be shown in the reader's language: a message key with
-- its values, or a translation from the model. The English text beside it stays as the fallback.
alter table public.findings    add column localized jsonb;
alter table public.reviews     add column ai_summary_localized jsonb;
alter table public.deployments add column error_localized jsonb;

-- 3. Traces of reviews, deployments and, later, agent calls. Shaped like OpenTelemetry: a trace
-- ID is 16 bytes and a span ID is 8, so they can be exported without renaming anything.
create table public.traces (
  id            uuid primary key default gen_random_uuid(),
  kind          text not null check (kind in ('review', 'deployment', 'agent')),
  app_id        uuid not null references public.apps(id) on delete cascade,
  submission_id uuid references public.submissions(id) on delete cascade,
  -- A deployment that is continued keeps its one trace.
  deployment_id uuid unique references public.deployments(id) on delete cascade,
  status        text not null default 'running' check (status in ('running', 'ok', 'error', 'interrupted', 'blocked')),
  error_code    text check (char_length(error_code) <= 100),
  attributes    jsonb not null default '{}',
  started_at    timestamptz not null default clock_timestamp(),
  ended_at      timestamptz,
  check ((status = 'running') = (ended_at is null))
);
create index traces_started_at_idx on public.traces (started_at desc);
create index traces_app_id_idx on public.traces (app_id, started_at desc);
create index traces_submission_id_idx on public.traces (submission_id);

create table public.spans (
  trace_id   uuid not null references public.traces(id) on delete cascade,
  id         text not null check (id ~ '^[0-9a-f]{16}$'),
  name       text not null check (char_length(name) <= 60),
  status     text not null default 'running' check (status in ('running', 'ok', 'error', 'interrupted', 'blocked')),
  error_code text check (char_length(error_code) <= 100),
  attributes jsonb not null default '{}',
  started_at timestamptz not null,
  ended_at   timestamptz,
  primary key (trace_id, id),
  check ((status = 'running') = (ended_at is null))
);

-- 4. Who reads what.
alter table public.traces enable row level security;
alter table public.spans  enable row level security;
create policy traces_select on public.traces for select to authenticated
  using ((select private.member_role()) in ('operator', 'reviewer')
         or app_id in (select a.id from public.apps a where a.owner_id = (select auth.uid())));
-- traces is already filtered by the policy above.
create policy spans_select on public.spans for select to authenticated
  using (trace_id in (select t.id from public.traces t));
grant select on public.traces, public.spans to authenticated;

alter policy deployments_select on public.deployments
  using ((select private.member_role()) in ('operator', 'reviewer')
         or app_id in (select a.id from public.apps a where a.owner_id = (select auth.uid())));
