-- Vibe Gate: app registration, review, decisions and audit trail.
--
-- Access model
--   * Only the portal's server writes. `authenticated` gets SELECT and nothing else, so a
--     signed-in user calling the Data API directly cannot change a score, approve an app
--     or touch the audit log.
--   * Accounts are invite-only, and an account without a `members` row sees nothing.
--   * The catalog (apps, members) is visible to every member. Findings, decisions and
--     submissions are visible to the app's owner and to security reviewers.

create schema private;

create table public.members (
  user_id      text primary key references auth."user"(id) on delete cascade,
  email        text not null,
  display_name text not null,
  role         text not null check (role in ('developer', 'reviewer')),
  created_at   timestamptz not null default now()
);

create table public.apps (
  id          uuid primary key default gen_random_uuid(),
  owner_id    text not null references public.members(user_id),
  name        text not null check (char_length(name) between 2 and 80),
  description text not null default '' check (char_length(description) <= 500),
  data_level  text not null check (data_level in ('public', 'internal', 'confidential', 'restricted')),
  status      text not null default 'reviewing'
              check (status in ('reviewing', 'awaiting_approval', 'approved', 'rejected', 'review_failed')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index apps_owner_id_idx on public.apps (owner_id);

-- One immutable snapshot of submitted source. Reviews and approvals point at this row, so an
-- approval covers exactly these bytes.
create table public.submissions (
  id            uuid primary key default gen_random_uuid(),
  app_id        uuid not null references public.apps(id) on delete restrict,
  version       integer not null check (version > 0),
  source_type   text not null check (source_type in ('zip', 'github')),
  source_label  text not null,
  commit_sha    text,
  source_sha256 text not null check (source_sha256 ~ '^[0-9a-f]{64}$'),
  source_bytes  integer not null check (source_bytes > 0),
  submitted_by  text not null references public.members(user_id),
  created_at    timestamptz not null default now(),
  unique (app_id, version)
);
create index submissions_submitted_by_idx on public.submissions (submitted_by);

-- The source itself is kept apart and is never granted to a client role.
create table public.submission_archives (
  submission_id uuid primary key references public.submissions(id) on delete restrict,
  archive       bytea not null
);

create table public.reviews (
  id              uuid primary key default gen_random_uuid(),
  submission_id   uuid not null references public.submissions(id) on delete restrict,
  risk_score      integer not null check (risk_score between 0 and 100),
  risk_band       text not null check (risk_band in ('low', 'medium', 'high', 'critical')),
  files_reviewed  integer not null,
  files_skipped   integer not null,
  engine_version  text not null,
  ai_mode         text not null check (ai_mode in ('stub', 'bedrock')),
  ai_status       text not null check (ai_status in ('completed', 'failed')),
  ai_model        text,
  ai_summary      text not null default '',
  created_at      timestamptz not null default now()
);
create index reviews_submission_id_idx on public.reviews (submission_id);

create table public.findings (
  id          bigint generated always as identity primary key,
  review_id   uuid not null references public.reviews(id) on delete restrict,
  source      text not null check (source in ('static', 'ai')),
  rule_id     text not null,
  severity    text not null check (severity in ('critical', 'high', 'medium', 'low')),
  title       text not null,
  detail      text not null,
  file_path   text,
  line        integer,
  evidence    text,
  suggestion  text not null,
  points      integer not null default 0
);
create index findings_review_id_idx on public.findings (review_id);

create table public.decisions (
  id            uuid primary key default gen_random_uuid(),
  review_id     uuid not null unique references public.reviews(id) on delete restrict,
  outcome       text not null check (outcome in ('approved', 'rejected')),
  is_exception  boolean not null default false,
  reason        text not null check (char_length(reason) between 1 and 1000),
  source_sha256 text not null,
  decided_by    text not null references public.members(user_id),
  decided_at    timestamptz not null default now()
);
create index decisions_decided_by_idx on public.decisions (decided_by);

-- Backstop for the rules the server also checks: only reviewers decide, never on their own
-- app, and the decision names the reviewed source.
create function private.check_decision() returns trigger
language plpgsql set search_path = '' as $$
declare
  v_owner text;
  v_hash  text;
begin
  select a.owner_id, s.source_sha256 into v_owner, v_hash
    from public.reviews r
    join public.submissions s on s.id = r.submission_id
    join public.apps a on a.id = s.app_id
   where r.id = new.review_id;
  if v_owner = new.decided_by then
    raise exception 'a member cannot decide on their own app';
  end if;
  if v_hash is distinct from new.source_sha256 then
    raise exception 'the decision does not match the reviewed source';
  end if;
  if not exists (select 1 from public.members m where m.user_id = new.decided_by and m.role = 'reviewer') then
    raise exception 'only a security reviewer can decide';
  end if;
  return new;
end $$;
create trigger decisions_check before insert on public.decisions
  for each row execute function private.check_decision();

-- Append-only, hash-chained audit trail. An edit made around the triggers breaks the chain,
-- which private.verify_audit_chain() reports.
create table public.audit_log (
  seq        bigint primary key,
  at         timestamptz not null,
  actor_id   text,
  actor_name text not null,
  action     text not null,
  app_id     uuid,
  app_name   text,
  details    jsonb not null default '{}'::jsonb,
  prev_hash  text not null,
  hash       text not null
);
create index audit_log_app_id_idx on public.audit_log (app_id);

create function private.audit_hash(r public.audit_log) returns text
language sql immutable set search_path = '' as $$
  select encode(sha256(convert_to(jsonb_build_array(
    r.seq, extract(epoch from r.at), r.actor_id, r.actor_name, r.action, r.app_id, r.app_name, r.details, r.prev_hash
  )::text, 'UTF8')), 'hex')
$$;

create function private.audit_chain() returns trigger
language plpgsql set search_path = '' as $$
declare
  last_row public.audit_log;
begin
  perform pg_advisory_xact_lock(7204711);
  select * into last_row from public.audit_log order by seq desc limit 1;
  new.seq := coalesce(last_row.seq, 0) + 1;
  new.at := clock_timestamp();
  new.prev_hash := coalesce(last_row.hash, repeat('0', 64));
  new.hash := private.audit_hash(new);
  return new;
end $$;
create trigger audit_log_chain before insert on public.audit_log
  for each row execute function private.audit_chain();

create function private.refuse_change() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception '% is append-only', tg_table_name;
end $$;
create trigger audit_log_immutable before update or delete or truncate on public.audit_log
  for each statement execute function private.refuse_change();
create trigger decisions_immutable before update or delete or truncate on public.decisions
  for each statement execute function private.refuse_change();
create trigger submissions_immutable before update or delete or truncate on public.submissions
  for each statement execute function private.refuse_change();
create trigger submission_archives_immutable before update or delete or truncate on public.submission_archives
  for each statement execute function private.refuse_change();

-- Returns the first broken entry, or null when the chain is intact.
create function private.verify_audit_chain() returns bigint
language sql stable set search_path = '' as $$
  select min(x.seq) from (
    select a.seq,
           a.hash = private.audit_hash(a)
             and a.prev_hash = coalesce(lag(a.hash) over (order by a.seq), repeat('0', 64))
             and a.seq = coalesce(lag(a.seq) over (order by a.seq), 0) + 1 as ok
      from public.audit_log a
  ) x where not x.ok
$$;

-- Row level security -------------------------------------------------------------------

create function private.member_role() returns text
language sql stable security definer set search_path = '' as $$
  select m.role from public.members m where m.user_id = (select auth.uid())
$$;
revoke execute on function private.member_role() from public;
grant usage on schema private to authenticated;
grant execute on function private.member_role() to authenticated;

alter table public.members             enable row level security;
alter table public.apps                enable row level security;
alter table public.submissions         enable row level security;
alter table public.submission_archives enable row level security;
alter table public.reviews             enable row level security;
alter table public.findings            enable row level security;
alter table public.decisions           enable row level security;
alter table public.audit_log           enable row level security;

create policy members_select on public.members for select to authenticated
  using ((select private.member_role()) is not null);
create policy apps_select on public.apps for select to authenticated
  using ((select private.member_role()) is not null);
create policy submissions_select on public.submissions for select to authenticated
  using ((select private.member_role()) = 'reviewer'
         or app_id in (select a.id from public.apps a where a.owner_id = (select auth.uid())));
-- submissions is already filtered by the policy above.
create policy reviews_select on public.reviews for select to authenticated
  using (submission_id in (select s.id from public.submissions s));
create policy findings_select on public.findings for select to authenticated
  using (review_id in (select r.id from public.reviews r));
create policy decisions_select on public.decisions for select to authenticated
  using (review_id in (select r.id from public.reviews r));
create policy audit_select on public.audit_log for select to authenticated
  using ((select private.member_role()) = 'reviewer');

grant select on public.members, public.apps, public.submissions, public.reviews,
                public.findings, public.decisions, public.audit_log to authenticated;
-- submission_archives: no grant and no policy, on purpose.
