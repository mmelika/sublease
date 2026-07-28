-- ==================== migrations/0001_extensions.sql ====================

-- Extensions and shared helpers.

create extension if not exists "pgcrypto"; -- gen_random_uuid
create extension if not exists "citext";   -- case-insensitive text (email domains)
-- btree_gist lets us combine GIST with btree cols if needed later.
create extension if not exists "btree_gist";

-- Shared updated_at trigger. Attach to any table that needs it.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;


-- ==================== migrations/0002_schools.sql ====================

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


-- ==================== migrations/0003_users.sql ====================

-- public.users extends auth.users with profile fields.
-- One-to-one: public.users.id = auth.users.id.

create table public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  school_id uuid not null references public.schools(id) on delete restrict,
  email citext not null unique,
  full_name text,
  display_name text,
  grad_year int,
  major text,
  bio text,
  profile_photo_url text,
  email_verified_at timestamptz,
  is_admin boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger users_set_updated_at
  before update on public.users
  for each row execute function public.set_updated_at();

create index users_school_id_idx on public.users (school_id);

alter table public.users enable row level security;

-- Auth helper: is the current request made by an admin user?
create or replace function public.current_user_is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select is_admin from public.users where id = auth.uid()),
    false
  );
$$;

create or replace function public.current_user_school_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select school_id from public.users where id = auth.uid();
$$;

-- Every authenticated user sees their own row.
create policy "users_select_self"
  on public.users for select
  to authenticated
  using (id = auth.uid());

-- Any authenticated user in the same school can see public profile fields of
-- another user (used on listings + profile pages). RLS can't column-restrict
-- directly; in the app layer we only SELECT the public-safe columns for
-- non-self reads. This policy still allows row visibility — combined with a
-- SECURITY DEFINER view or careful client selects, sensitive fields stay
-- server-side.
create policy "users_select_same_school"
  on public.users for select
  to authenticated
  using (school_id = public.current_user_school_id());

-- Admins can see everyone (cross-school).
create policy "users_select_admin"
  on public.users for select
  to authenticated
  using (public.current_user_is_admin());

-- Users can update their own profile, but cannot change school_id or is_admin.
create policy "users_update_self"
  on public.users for update
  to authenticated
  using (id = auth.uid())
  with check (
    id = auth.uid()
    and school_id = public.current_user_school_id()
    and is_admin = public.current_user_is_admin()
  );

-- Admin write-all escape hatch.
create policy "users_admin_all"
  on public.users for all
  to authenticated
  using (public.current_user_is_admin())
  with check (public.current_user_is_admin());

-- Trigger: when a new auth.users row is created, insert a matching public.users
-- row iff the email domain matches a known school. If not, raise an exception
-- so the auth signup fails. This is the DB-level .edu gate (defense in depth
-- behind the Server Action check in M3).
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  matched_school uuid;
  domain text;
begin
  domain := lower(split_part(new.email, '@', 2));
  if domain is null or domain = '' then
    raise exception 'Signup rejected: missing email domain';
  end if;

  select id into matched_school from public.schools where email_domain = domain;
  if matched_school is null then
    raise exception 'Signup rejected: email domain % is not an allowed school', domain;
  end if;

  insert into public.users (id, school_id, email, email_verified_at)
  values (
    new.id,
    matched_school,
    new.email,
    new.email_confirmed_at
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

-- Keep public.users.email_verified_at in sync with auth.users.email_confirmed_at.
create or replace function public.sync_email_verified()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.email_confirmed_at is distinct from old.email_confirmed_at then
    update public.users
       set email_verified_at = new.email_confirmed_at
     where id = new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists on_auth_user_updated on auth.users;
create trigger on_auth_user_updated
  after update on auth.users
  for each row execute function public.sync_email_verified();


-- ==================== migrations/0004_academic_terms.sql ====================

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


-- ==================== migrations/0005_listings.sql ====================

-- Listings table. sublease_range is a generated daterange for GIST overlap queries.

create table public.listings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  school_id uuid not null references public.schools(id) on delete restrict,

  title text not null,
  street_address text not null,
  cross_street text,
  neighborhood text,
  lat numeric(9, 6),
  lng numeric(9, 6),

  rent_monthly int not null check (rent_monthly >= 0),

  sublease_start date not null,
  sublease_end date not null,
  sublease_range daterange generated always as (
    daterange(sublease_start, sublease_end, '[]')
  ) stored,

  lease_end_date date,
  covers_full_lease boolean not null default false,

  bedrooms int not null check (bedrooms >= 0),
  bathrooms numeric(3, 1) not null check (bathrooms >= 0),
  furnished boolean not null default false,
  pets_allowed boolean not null default false,
  parking text check (parking in ('none', 'street', 'assigned', 'garage')),

  description text,
  preferred_tenant_notes text,

  status text not null default 'active'
    check (status in ('active', 'paused', 'filled', 'expired')),

  -- Disclaimer acceptance audit trail (plan §6.1).
  disclaimer_accepted_at timestamptz,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint listings_date_order check (sublease_end >= sublease_start)
);

create trigger listings_set_updated_at
  before update on public.listings
  for each row execute function public.set_updated_at();

-- Indexes per plan §2.
create index listings_school_status_idx on public.listings (school_id, status);
create index listings_rent_idx on public.listings (rent_monthly);
create index listings_bedrooms_idx on public.listings (bedrooms);
create index listings_user_idx on public.listings (user_id);
create index listings_sublease_range_gist_idx
  on public.listings using gist (sublease_range);

alter table public.listings enable row level security;

-- Any verified user in the same school can view active listings.
-- Listing authors can see their own listings regardless of status.
create policy "listings_select_same_school_verified"
  on public.listings for select
  to authenticated
  using (
    (
      status = 'active'
      and school_id = (select school_id from public.users where id = auth.uid())
      and (select email_verified_at is not null from public.users where id = auth.uid())
    )
    or user_id = auth.uid()
    or public.current_user_is_admin()
  );

-- Author can insert listings tied to their own user row and school, but only
-- when their email is verified.
create policy "listings_insert_self"
  on public.listings for insert
  to authenticated
  with check (
    user_id = auth.uid()
    and school_id = (select school_id from public.users where id = auth.uid())
    and (select email_verified_at is not null from public.users where id = auth.uid())
  );

-- Author can update/delete their own listings. school_id and user_id are
-- immutable from their side.
create policy "listings_update_self"
  on public.listings for update
  to authenticated
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and school_id = (select school_id from public.users where id = auth.uid())
  );

create policy "listings_delete_self"
  on public.listings for delete
  to authenticated
  using (user_id = auth.uid());

-- Admin escape hatch.
create policy "listings_admin_all"
  on public.listings for all
  to authenticated
  using (public.current_user_is_admin())
  with check (public.current_user_is_admin());


-- ==================== migrations/0006_listing_photos.sql ====================

-- Listing photos. Files live in the `listing-photos` storage bucket (created
-- in 0012_storage.sql); this table tracks the URL + ordering.

create table public.listing_photos (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings(id) on delete cascade,
  url text not null,
  storage_path text,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger listing_photos_set_updated_at
  before update on public.listing_photos
  for each row execute function public.set_updated_at();

create index listing_photos_listing_idx
  on public.listing_photos (listing_id, sort_order);

alter table public.listing_photos enable row level security;

-- Visibility follows the parent listing's visibility.
create policy "listing_photos_select_via_listing"
  on public.listing_photos for select
  to authenticated
  using (
    exists (
      select 1 from public.listings l
      where l.id = listing_id
        and (
          (
            l.status = 'active'
            and l.school_id = (select school_id from public.users where id = auth.uid())
            and (select email_verified_at is not null from public.users where id = auth.uid())
          )
          or l.user_id = auth.uid()
          or public.current_user_is_admin()
        )
    )
  );

-- Author can insert/update/delete photos on their own listings.
create policy "listing_photos_author_write"
  on public.listing_photos for all
  to authenticated
  using (
    exists (
      select 1 from public.listings l
      where l.id = listing_id and l.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.listings l
      where l.id = listing_id and l.user_id = auth.uid()
    )
  );

create policy "listing_photos_admin_all"
  on public.listing_photos for all
  to authenticated
  using (public.current_user_is_admin())
  with check (public.current_user_is_admin());


-- ==================== migrations/0007_listing_terms.sql ====================

-- Many-to-many: listings ↔ academic_terms.

create table public.listing_terms (
  listing_id uuid not null references public.listings(id) on delete cascade,
  term_id uuid not null references public.academic_terms(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (listing_id, term_id)
);

create index listing_terms_term_idx on public.listing_terms (term_id);

alter table public.listing_terms enable row level security;

-- Read visibility follows the listing.
create policy "listing_terms_select_via_listing"
  on public.listing_terms for select
  to authenticated
  using (
    exists (
      select 1 from public.listings l
      where l.id = listing_id
        and (
          (
            l.status = 'active'
            and l.school_id = (select school_id from public.users where id = auth.uid())
            and (select email_verified_at is not null from public.users where id = auth.uid())
          )
          or l.user_id = auth.uid()
          or public.current_user_is_admin()
        )
    )
  );

create policy "listing_terms_author_write"
  on public.listing_terms for all
  to authenticated
  using (
    exists (
      select 1 from public.listings l
      where l.id = listing_id and l.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.listings l
      where l.id = listing_id and l.user_id = auth.uid()
    )
  );

create policy "listing_terms_admin_all"
  on public.listing_terms for all
  to authenticated
  using (public.current_user_is_admin())
  with check (public.current_user_is_admin());


-- ==================== migrations/0008_threads_messages.sql ====================

-- Threads + messages with contact-info scrubbing (enforced in app layer; DB
-- stores flagged bool + scrub metadata).

create table public.threads (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings(id) on delete cascade,
  subleasor_id uuid not null references public.users(id) on delete cascade,
  subleasee_id uuid not null references public.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (listing_id, subleasee_id),
  check (subleasor_id <> subleasee_id)
);

create trigger threads_set_updated_at
  before update on public.threads
  for each row execute function public.set_updated_at();

create index threads_subleasor_idx on public.threads (subleasor_id);
create index threads_subleasee_idx on public.threads (subleasee_id);
create index threads_listing_idx on public.threads (listing_id);

alter table public.threads enable row level security;

-- Only participants (and admins) can read a thread.
create policy "threads_select_participants"
  on public.threads for select
  to authenticated
  using (
    auth.uid() in (subleasor_id, subleasee_id)
    or public.current_user_is_admin()
  );

-- Anyone can create a thread where they are the subleasee (messaging a listing
-- author). The subleasor must be the listing's author.
create policy "threads_insert_subleasee"
  on public.threads for insert
  to authenticated
  with check (
    subleasee_id = auth.uid()
    and subleasor_id = (select user_id from public.listings where id = listing_id)
    and (select email_verified_at is not null from public.users where id = auth.uid())
  );

-- No user-level updates or deletes (threads are immutable containers).

create policy "threads_admin_all"
  on public.threads for all
  to authenticated
  using (public.current_user_is_admin())
  with check (public.current_user_is_admin());


create table public.messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.threads(id) on delete cascade,
  sender_id uuid not null references public.users(id) on delete cascade,
  body text not null,
  body_flagged boolean not null default false,
  flag_reasons jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index messages_thread_time_idx
  on public.messages (thread_id, created_at desc);

alter table public.messages enable row level security;

-- Read: participants only.
create policy "messages_select_participants"
  on public.messages for select
  to authenticated
  using (
    exists (
      select 1 from public.threads t
      where t.id = thread_id
        and auth.uid() in (t.subleasor_id, t.subleasee_id)
    )
    or public.current_user_is_admin()
  );

-- Insert: sender must be a thread participant.
create policy "messages_insert_participants"
  on public.messages for insert
  to authenticated
  with check (
    sender_id = auth.uid()
    and exists (
      select 1 from public.threads t
      where t.id = thread_id
        and auth.uid() in (t.subleasor_id, t.subleasee_id)
    )
  );

-- No updates/deletes from users. Admin can moderate.
create policy "messages_admin_all"
  on public.messages for all
  to authenticated
  using (public.current_user_is_admin())
  with check (public.current_user_is_admin());

-- Keep thread.updated_at in sync with latest message for inbox sorting.
create or replace function public.bump_thread_updated_at()
returns trigger
language plpgsql
as $$
begin
  update public.threads set updated_at = now() where id = new.thread_id;
  return new;
end;
$$;

create trigger messages_bump_thread
  after insert on public.messages
  for each row execute function public.bump_thread_updated_at();


-- ==================== migrations/0009_reports.sql ====================

-- Reports of listings / users / messages.

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.users(id) on delete cascade,
  target_type text not null check (target_type in ('listing', 'user', 'message')),
  target_id uuid not null,
  reason text not null,
  notes text,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger reports_set_updated_at
  before update on public.reports
  for each row execute function public.set_updated_at();

create index reports_target_idx on public.reports (target_type, target_id);
create index reports_reporter_idx on public.reports (reporter_id);
create index reports_resolved_idx on public.reports (resolved_at);

alter table public.reports enable row level security;

-- Reporter can read their own reports. Admins read all.
create policy "reports_select_own_or_admin"
  on public.reports for select
  to authenticated
  using (reporter_id = auth.uid() or public.current_user_is_admin());

create policy "reports_insert_self"
  on public.reports for insert
  to authenticated
  with check (reporter_id = auth.uid());

create policy "reports_admin_update"
  on public.reports for update
  to authenticated
  using (public.current_user_is_admin())
  with check (public.current_user_is_admin());

create policy "reports_admin_delete"
  on public.reports for delete
  to authenticated
  using (public.current_user_is_admin());


-- ==================== migrations/0010_waitlist.sql ====================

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


-- ==================== migrations/0011_rate_limits.sql ====================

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


-- ==================== migrations/0012_storage.sql ====================

-- Storage buckets. `listing-photos` is public-read (since photos are shown on
-- listings); `avatars` is public-read. Uploads and deletes are authenticated
-- and scoped to the uploader's own prefix.

insert into storage.buckets (id, name, public)
values ('listing-photos', 'listing-photos', true)
on conflict (id) do update set public = excluded.public;

insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do update set public = excluded.public;

-- Policies: uploaders can manage files only under `<auth.uid()>/...` paths.
-- Public read is granted via the bucket being public; we still add explicit
-- read policies for clarity under RLS.

create policy "listing_photos_public_read"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'listing-photos');

create policy "listing_photos_owner_write"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'listing-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "listing_photos_owner_update"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'listing-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "listing_photos_owner_delete"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'listing-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "avatars_public_read"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'avatars');

create policy "avatars_owner_write"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "avatars_owner_update"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "avatars_owner_delete"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );


-- ==================== migrations/0013_seed.sql ====================

-- Seed: Cal Poly SLO + academic terms spanning the quarter→semester transition.
-- Safe to re-run; all inserts use ON CONFLICT DO NOTHING.

insert into public.schools (name, email_domain, city, state)
values
  ('California Polytechnic State University, San Luis Obispo', 'calpoly.edu', 'San Luis Obispo', 'CA')
on conflict (email_domain) do nothing;

-- Academic terms. Plan §6.2: keep the quarter calendar (through Spring 2026)
-- AND the new semester calendar (starting Fall 2026) both resolvable.
with s as (select id from public.schools where email_domain = 'calpoly.edu')
insert into public.academic_terms (school_id, name, kind, start_date, end_date)
select s.id, v.name, v.kind, v.start_date::date, v.end_date::date
from s, (values
  -- Quarter system (legacy — Cal Poly SLO through 2025–2026 AY)
  ('Fall Quarter 2025',    'quarter',         '2025-09-18', '2025-12-12'),
  ('Winter Quarter 2026',  'quarter',         '2026-01-05', '2026-03-20'),
  ('Spring Quarter 2026',  'quarter',         '2026-03-30', '2026-06-12'),
  ('Summer 2026',          'summer-session',  '2026-06-15', '2026-09-04'),

  -- Semester system (new — Cal Poly SLO starting 2026–2027 AY).
  -- Dates are approximate; admins can adjust at /admin/terms.
  ('Fall Semester 2026',   'semester',        '2026-08-24', '2026-12-18'),
  ('Spring Semester 2027', 'semester',        '2027-01-11', '2027-05-14'),
  ('Summer 2027',          'summer-session',  '2027-05-24', '2027-08-06')
) as v(name, kind, start_date, end_date)
on conflict do nothing;


-- ==================== migrations/0014_admin_helpers.sql ====================

-- Admin provisioning helpers. Plan §6.4 suggests hardcoding an admin email;
-- we prefer a function so you can run it once against your real account
-- after you've signed up.
--
-- Usage (via Supabase SQL editor, as service role):
--   select public.promote_admin_by_email('marco@calpoly.edu');
--
-- If your admin account doesn't use a school email (you're the operator, not
-- a student), first call `public.add_admin_school('melika.com')` to whitelist
-- your own domain, then sign up normally, then promote.

create or replace function public.add_admin_school(p_domain text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  school_id uuid;
begin
  insert into public.schools (name, email_domain, city, state)
  values ('Operator (admin-only)', lower(p_domain), null, null)
  on conflict (email_domain) do update set name = excluded.name
  returning id into school_id;

  return school_id;
end;
$$;

create or replace function public.promote_admin_by_email(p_email text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.users
     set is_admin = true
   where email = lower(p_email);

  if not found then
    raise exception 'No public.users row for %; have they signed up yet?', p_email;
  end if;
end;
$$;

