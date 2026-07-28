-- Schools (multi-school-ready, seeded with Cal Poly SLO).

create table public.schools (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email_domain citext not null unique,
  city text,
  state text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger schools_set_updated_at
  before update on public.schools
  for each row execute function public.set_updated_at();

alter table public.schools enable row level security;

-- Anyone authenticated can read schools (needed to render signup/filter UI).
create policy "schools_read_authenticated"
  on public.schools for select
  to authenticated
  using (true);

-- Anon readers only need to see schools for the public landing page.
create policy "schools_read_anon"
  on public.schools for select
  to anon
  using (true);

-- No insert/update/delete via RLS; admins use the service role.
