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
