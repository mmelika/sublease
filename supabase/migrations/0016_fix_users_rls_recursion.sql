-- Avoid recursive self-queries in public.users RLS policies.
-- The previous policy definitions selected from public.users directly, which
-- causes authenticated reads to fail with:
--   infinite recursion detected in policy for relation "users"

create or replace function public.current_user_school_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select school_id from public.users where id = auth.uid();
$$;

drop policy if exists "users_select_same_school" on public.users;
create policy "users_select_same_school"
  on public.users for select
  to authenticated
  using (school_id = public.current_user_school_id());

drop policy if exists "users_update_self" on public.users;
create policy "users_update_self"
  on public.users for update
  to authenticated
  using (id = auth.uid())
  with check (
    id = auth.uid()
    and school_id = public.current_user_school_id()
    and is_admin = public.current_user_is_admin()
  );
