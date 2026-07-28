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
--
-- Drop-then-create makes this migration idempotent across re-runs (storage
-- schema isn't wiped by the usual public-schema reset).

drop policy if exists "listing_photos_public_read" on storage.objects;
drop policy if exists "listing_photos_owner_write" on storage.objects;
drop policy if exists "listing_photos_owner_update" on storage.objects;
drop policy if exists "listing_photos_owner_delete" on storage.objects;
drop policy if exists "avatars_public_read" on storage.objects;
drop policy if exists "avatars_owner_write" on storage.objects;
drop policy if exists "avatars_owner_update" on storage.objects;
drop policy if exists "avatars_owner_delete" on storage.objects;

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
