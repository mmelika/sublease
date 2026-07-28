# Supabase

Migrations are plain SQL files in `migrations/`, numbered in the order they
must be applied.

## Applying migrations

### Option A — Supabase Studio (fastest for MVP)

1. Open your project at <https://supabase.com/dashboard>.
2. Go to **SQL Editor** → **New query**.
3. Paste the contents of each migration file **in numerical order** and run.
4. Verify the tables exist under **Table Editor**.

### Option B — Supabase CLI

```bash
brew install supabase/tap/supabase
supabase link --project-ref <your-project-ref>
supabase db push
```

## Admin bootstrap

Because the `.edu` gate blocks non-student domains, you (the operator) need
to whitelist your own domain before signing up, then promote yourself:

```sql
-- 1. Whitelist your admin domain (one-time).
select public.add_admin_school('melika.com');

-- 2. Sign up at /signup using your admin email. Confirm email.

-- 3. Promote yourself (idempotent).
select public.promote_admin_by_email('marco@melika.com');
```

## Email-confirm flow in local testing

Supabase's free tier has strict limits on auth emails (~4/hour/address).
While developing, you can turn off email confirmation entirely in
**Authentication → Providers → Email** → *Confirm email = off*. Turn it back
on before closed beta.

## Resetting the DB (nuclear option)

From the SQL editor:

```sql
drop schema public cascade;
create schema public;
grant all on schema public to postgres, anon, authenticated, service_role;
-- Then re-run all migrations.
```
