-- Deployments of approved versions. The portal's server adds a row; the deployer, which runs
-- with its own role, carries it out and records each step.

alter table public.apps
  add column live_url     text check (live_url ~ '^https://'),
  add column live_version integer;

create table public.deployments (
  id                    uuid primary key default gen_random_uuid(),
  app_id                uuid not null references public.apps(id) on delete restrict,
  decision_id           uuid not null references public.decisions(id) on delete restrict,
  source_sha256         text not null,
  mode                  text not null check (mode in ('amplify', 'simulated')),
  status                text not null default 'queued'
                        check (status in ('queued', 'preparing', 'securing', 'uploading', 'building', 'verifying', 'succeeded', 'failed')),
  amplify_app           text,
  amplify_deployment_id text,
  url                   text,
  error                 text,
  requested_by          text not null references public.members(user_id),
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  -- While a deployer run holds the job. A run that dies stops blocking it when this passes.
  lease_until           timestamptz,
  finished_at           timestamptz,
  check ((status in ('succeeded', 'failed')) = (finished_at is not null))
);
create index deployments_app_id_idx on public.deployments (app_id, created_at desc);
create index deployments_decision_id_idx on public.deployments (decision_id);
create index deployments_requested_by_idx on public.deployments (requested_by);
-- One deployment of an app at a time.
create unique index deployments_one_active_idx on public.deployments (app_id) where finished_at is null;

-- Backstop for what the server and the deployer also check: only an approved decision on this
-- app can be deployed, with the hash that was approved, and neither can change afterwards.
create function private.check_deployment() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    if (new.app_id, new.decision_id, new.source_sha256, new.mode, new.requested_by)
       is distinct from (old.app_id, old.decision_id, old.source_sha256, old.mode, old.requested_by) then
      raise exception 'what a deployment deploys cannot change';
    end if;
    if old.finished_at is not null then
      raise exception 'a finished deployment cannot change';
    end if;
    return new;
  end if;
  if not exists (
    select 1
      from public.decisions d
      join public.reviews r on r.id = d.review_id
      join public.submissions s on s.id = r.submission_id
     where d.id = new.decision_id and d.outcome = 'approved'
       and d.source_sha256 = new.source_sha256 and s.source_sha256 = new.source_sha256
       and s.app_id = new.app_id
  ) then
    raise exception 'only an approved version can be deployed';
  end if;
  return new;
end $$;
create trigger deployments_check before insert or update on public.deployments
  for each row execute function private.check_deployment();
create trigger deployments_keep before delete or truncate on public.deployments
  for each statement execute function private.refuse_change();

alter table public.deployments enable row level security;
-- Every member may see an app's address, in apps. The steps and errors are for the owner and reviewers.
create policy deployments_select on public.deployments for select to authenticated
  using ((select private.member_role()) = 'reviewer'
         or app_id in (select a.id from public.apps a where a.owner_id = (select auth.uid())));
grant select on public.deployments to authenticated;
