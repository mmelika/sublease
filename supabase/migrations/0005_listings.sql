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
