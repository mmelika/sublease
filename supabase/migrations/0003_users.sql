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
  using (
    school_id = (select school_id from public.users where id = auth.uid())
  );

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
    and school_id = (select school_id from public.users u2 where u2.id = auth.uid())
    and is_admin = (select is_admin from public.users u3 where u3.id = auth.uid())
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
