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
