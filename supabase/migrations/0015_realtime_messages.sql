-- Enable Supabase Realtime replication for messages + threads so clients can
-- subscribe to new rows inside a thread.

alter publication supabase_realtime add table public.messages;
alter publication supabase_realtime add table public.threads;
