create table public.workspace_songs (
  id text primary key check (id ~ '^[a-zA-Z0-9_-]{1,100}$'),
  name text not null check (char_length(trim(name)) between 1 and 500),
  seconds integer not null check (seconds between 1 and 5999),
  created_at timestamptz not null default now()
);

alter table public.workspace_songs enable row level security;
revoke all on public.workspace_songs from public, anon, authenticated;
grant select, insert, update on public.workspace_songs to service_role;
