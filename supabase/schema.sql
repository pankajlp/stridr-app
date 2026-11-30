-- Stridr — Supabase schema for Phase 2 cloud sync.
-- Run this once in your Supabase project: Dashboard → SQL Editor → paste → Run.

create table if not exists public.activities (
  id              text primary key,
  user_id         uuid not null references auth.users (id) on delete cascade,
  sport           text not null,
  title           text not null,
  started_at      bigint not null,       -- epoch milliseconds
  moving_seconds  integer not null,
  elapsed_seconds integer not null,
  distance_meters double precision not null,
  elevation_gain  double precision not null,
  path            jsonb not null default '[]'::jsonb,
  updated_at      bigint not null,       -- epoch milliseconds (last-write-wins)
  deleted         boolean not null default false
);

-- Fast incremental pulls: "my rows changed since X".
create index if not exists activities_user_updated_idx
  on public.activities (user_id, updated_at);

-- Row-level security: each user only ever sees and writes their own rows.
alter table public.activities enable row level security;

drop policy if exists "own activities - select" on public.activities;
create policy "own activities - select" on public.activities
  for select using (auth.uid() = user_id);

drop policy if exists "own activities - insert" on public.activities;
create policy "own activities - insert" on public.activities
  for insert with check (auth.uid() = user_id);

drop policy if exists "own activities - update" on public.activities;
create policy "own activities - update" on public.activities
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "own activities - delete" on public.activities;
create policy "own activities - delete" on public.activities
  for delete using (auth.uid() = user_id);
