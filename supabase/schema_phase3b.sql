-- Stridr — Phase 3b schema: comments, segments, and segment leaderboards.
-- Run once in your Supabase SQL Editor. Requires schema.sql + schema_phase3.sql.

-- ── Comments ───────────────────────────────────────────────────────────────
create table if not exists public.comments (
  id          text primary key,
  activity_id text not null,
  user_id     uuid not null references auth.users (id) on delete cascade,
  body        text not null,
  created_at  bigint not null
);

create index if not exists comments_activity_idx on public.comments (activity_id, created_at);

alter table public.comments enable row level security;

drop policy if exists "comments - read all" on public.comments;
create policy "comments - read all" on public.comments
  for select using (auth.role() = 'authenticated');

drop policy if exists "comments - create own" on public.comments;
create policy "comments - create own" on public.comments
  for insert with check (auth.uid() = user_id);

drop policy if exists "comments - delete own" on public.comments;
create policy "comments - delete own" on public.comments
  for delete using (auth.uid() = user_id);

-- ── Segments ───────────────────────────────────────────────────────────────
-- A named stretch of route. Public so leaderboards are global.
create table if not exists public.segments (
  id              text primary key,
  name            text not null,
  creator_id      uuid not null references auth.users (id) on delete cascade,
  sport           text not null default 'run',
  distance_meters double precision not null,
  path            jsonb not null,
  created_at      bigint not null
);

alter table public.segments enable row level security;

drop policy if exists "segments - read all" on public.segments;
create policy "segments - read all" on public.segments
  for select using (auth.role() = 'authenticated');

drop policy if exists "segments - create own" on public.segments;
create policy "segments - create own" on public.segments
  for insert with check (auth.uid() = creator_id);

drop policy if exists "segments - delete own" on public.segments;
create policy "segments - delete own" on public.segments
  for delete using (auth.uid() = creator_id);

-- ── Segment efforts ────────────────────────────────────────────────────────
-- One row per (athlete, activity) that covered a segment. `activity_id` is kept
-- for reference but intentionally NOT foreign-keyed, so an effort can be
-- recorded even if the underlying activity hasn't finished syncing.
create table if not exists public.segment_efforts (
  id              text primary key,
  segment_id      text not null references public.segments (id) on delete cascade,
  user_id         uuid not null references auth.users (id) on delete cascade,
  activity_id     text not null,
  elapsed_seconds integer not null,
  created_at      bigint not null
);

create index if not exists efforts_segment_idx on public.segment_efforts (segment_id, elapsed_seconds);
-- One effort per athlete per activity per segment.
create unique index if not exists efforts_unique_idx
  on public.segment_efforts (segment_id, activity_id);

alter table public.segment_efforts enable row level security;

drop policy if exists "efforts - read all" on public.segment_efforts;
create policy "efforts - read all" on public.segment_efforts
  for select using (auth.role() = 'authenticated');

drop policy if exists "efforts - create own" on public.segment_efforts;
create policy "efforts - create own" on public.segment_efforts
  for insert with check (auth.uid() = user_id);
