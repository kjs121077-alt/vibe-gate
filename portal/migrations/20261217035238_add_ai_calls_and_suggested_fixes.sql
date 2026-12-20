-- 1. Every paid model call, so that a daily limit can be kept. The portal writes a row before the
-- call with the most it can cost, and the real cost afterwards. A call that never reports back
-- stays counted at that amount. No client role can read or write this.
create table public.ai_calls (
  id            uuid primary key default gen_random_uuid(),
  submission_id uuid not null references public.submissions(id) on delete restrict,
  model         text not null check (char_length(model) <= 200),
  reserved_usd  numeric(10, 6) not null check (reserved_usd > 0),
  cost_usd      numeric(10, 6) check (cost_usd >= 0),
  input_tokens  integer check (input_tokens >= 0),
  output_tokens integer check (output_tokens >= 0),
  created_at    timestamptz not null default now()
);
create index ai_calls_created_at_idx on public.ai_calls (created_at);
create index ai_calls_submission_id_idx on public.ai_calls (submission_id);
alter table public.ai_calls enable row level security;
revoke all on public.ai_calls from public, anon, authenticated;

-- 2. A small edit the AI review suggests: {"before": …, "after": …}. `before` is in the reviewed
-- file word for word. Covered by the policies findings already has.
alter table public.findings add column fix jsonb;
