-- Optional: synced client answers and backup codes. Run once in the Supabase SQL editor,
-- then set SUPABASE_URL and SUPABASE_SERVICE_KEY in Vercel. Only the server (service key) reads or writes.
create table if not exists plainsight_answers (id text primary key, payload jsonb not null, updated_at timestamptz not null default now());
create table if not exists plainsight_backups (id text primary key, payload jsonb not null, updated_at timestamptz not null default now());
alter table plainsight_answers enable row level security;
alter table plainsight_backups enable row level security;
-- No policies: the anon key can do nothing; the service key bypasses RLS.
-- Optional clean-up: delete answers older than 30 days.
-- delete from plainsight_answers where updated_at < now() - interval '30 days';
