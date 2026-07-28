-- Table-driven rate limiting (plan §5). Counts actions per (bucket, subject,
-- time-window). Cheap and good enough for MVP; no Redis.

create table public.rate_limits (
  id uuid primary key default gen_random_uuid(),
  bucket text not null,              -- e.g. 'signup', 'listing_create', 'message_send'
  subject text not null,             -- user_id::text or ip
  window_start timestamptz not null, -- truncated to window granularity
  count int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (bucket, subject, window_start)
);

create trigger rate_limits_set_updated_at
  before update on public.rate_limits
  for each row execute function public.set_updated_at();

create index rate_limits_lookup_idx
  on public.rate_limits (bucket, subject, window_start desc);

alter table public.rate_limits enable row level security;

-- No direct user access; server code uses the service role.
create policy "rate_limits_admin_all"
  on public.rate_limits for all
  to authenticated
  using (public.current_user_is_admin())
  with check (public.current_user_is_admin());

-- Atomic increment helper: upserts (bucket, subject, window_start) and
-- returns the new count. Callers compare to their limit.
create or replace function public.rate_limit_hit(
  p_bucket text,
  p_subject text,
  p_window_seconds int
)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  new_count int;
  win timestamptz;
begin
  win := date_trunc('second', now())
       - (extract(epoch from now())::bigint % p_window_seconds) * interval '1 second';

  insert into public.rate_limits (bucket, subject, window_start, count)
  values (p_bucket, p_subject, win, 1)
  on conflict (bucket, subject, window_start)
  do update set count = public.rate_limits.count + 1,
                updated_at = now()
  returning count into new_count;

  return new_count;
end;
$$;

-- Periodic cleanup helper. Call from a cron once a day.
create or replace function public.rate_limit_prune(p_older_than interval)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  deleted int;
begin
  delete from public.rate_limits
   where window_start < now() - p_older_than;
  get diagnostics deleted = row_count;
  return deleted;
end;
$$;
