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
