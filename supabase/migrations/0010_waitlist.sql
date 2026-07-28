-- Pre-launch waitlist (plan §6.4 recommendation). Separate from users so
-- people can sign up before the app is open.

create table public.waitlist (
  id uuid primary key default gen_random_uuid(),
  email citext not null unique,
  school_domain citext,
  source text,
  created_at timestamptz not null default now()
);

alter table public.waitlist enable row level security;

-- Anonymous users can insert (and nothing else). Reads gated to admins.
create policy "waitlist_insert_anon"
  on public.waitlist for insert
  to anon, authenticated
  with check (true);

create policy "waitlist_admin_read"
  on public.waitlist for select
  to authenticated
  using (public.current_user_is_admin());
