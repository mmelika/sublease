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
