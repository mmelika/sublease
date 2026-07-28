-- Academic terms (free-text `kind` per plan §2: "No enums").
-- Admin-managed; used for "fits in term X" filters.

create table public.academic_terms (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  name text not null,           -- e.g. "Fall 2026"
  kind text,                    -- free text, e.g. "quarter", "semester", "summer-session"
  start_date date not null,
  end_date date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint academic_terms_date_order check (end_date >= start_date)
);

create trigger academic_terms_set_updated_at
  before update on public.academic_terms
  for each row execute function public.set_updated_at();

create index academic_terms_school_start_idx
  on public.academic_terms (school_id, start_date);

alter table public.academic_terms enable row level security;

-- Any signed-in user can read terms (for listing wizard + filters).
create policy "academic_terms_read_authenticated"
  on public.academic_terms for select
  to authenticated
  using (true);

create policy "academic_terms_read_anon"
  on public.academic_terms for select
  to anon
  using (true);

-- Only admins can insert/update/delete.
create policy "academic_terms_admin_write"
  on public.academic_terms for all
  to authenticated
  using (public.current_user_is_admin())
  with check (public.current_user_is_admin());
