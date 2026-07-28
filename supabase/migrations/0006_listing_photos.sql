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
