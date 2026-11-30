-- Stridr — Phase 3a schema: profiles, follows, kudos + social activity visibility.
-- Run once in your Supabase project (SQL Editor). Safe to re-run.
-- Assumes supabase/schema.sql (Phase 2) has already been applied.

-- ── Profiles ───────────────────────────────────────────────────────────────
-- One public profile per auth user. Readable by any signed-in athlete so names
-- show up in the feed; writable only by its owner.
create table if not exists public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default 'Athlete',
  created_at   bigint not null
);

alter table public.profiles enable row level security;

drop policy if exists "profiles - read all" on public.profiles;
create policy "profiles - read all" on public.profiles
  for select using (auth.role() = 'authenticated');

drop policy if exists "profiles - upsert own" on public.profiles;
create policy "profiles - upsert own" on public.profiles
  for insert with check (auth.uid() = id);

drop policy if exists "profiles - update own" on public.profiles;
create policy "profiles - update own" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

-- ── Follows ────────────────────────────────────────────────────────────────
-- follower_id follows following_id.
create table if not exists public.follows (
  follower_id  uuid not null references auth.users (id) on delete cascade,
  following_id uuid not null references auth.users (id) on delete cascade,
  created_at   bigint not null,
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);

create index if not exists follows_following_idx on public.follows (following_id);

alter table public.follows enable row level security;

-- You can see follow edges you're part of (who you follow, who follows you).
drop policy if exists "follows - read own" on public.follows;
create policy "follows - read own" on public.follows
  for select using (auth.uid() = follower_id or auth.uid() = following_id);

drop policy if exists "follows - create own" on public.follows;
create policy "follows - create own" on public.follows
  for insert with check (auth.uid() = follower_id);

drop policy if exists "follows - delete own" on public.follows;
create policy "follows - delete own" on public.follows
  for delete using (auth.uid() = follower_id);

-- ── Kudos (likes) ──────────────────────────────────────────────────────────
create table if not exists public.kudos (
  activity_id text not null references public.activities (id) on delete cascade,
  user_id     uuid not null references auth.users (id) on delete cascade,
  created_at  bigint not null,
  primary key (activity_id, user_id)
);

create index if not exists kudos_activity_idx on public.kudos (activity_id);

alter table public.kudos enable row level security;

-- Kudos are readable by any signed-in athlete (to show counts); you manage only
-- your own.
drop policy if exists "kudos - read all" on public.kudos;
create policy "kudos - read all" on public.kudos
  for select using (auth.role() = 'authenticated');

drop policy if exists "kudos - create own" on public.kudos;
create policy "kudos - create own" on public.kudos
  for insert with check (auth.uid() = user_id);

drop policy if exists "kudos - delete own" on public.kudos;
create policy "kudos - delete own" on public.kudos
  for delete using (auth.uid() = user_id);

-- ── Activity visibility ────────────────────────────────────────────────────
-- Replace the Phase-2 "own rows only" read policy: you can now also read the
-- activities of athletes you follow (that's what powers the feed). Writes stay
-- owner-only (unchanged).
drop policy if exists "own activities - select" on public.activities;
drop policy if exists "activities - select own or followed" on public.activities;
create policy "activities - select own or followed" on public.activities
  for select using (
    auth.uid() = user_id
    or exists (
      select 1 from public.follows f
      where f.follower_id = auth.uid() and f.following_id = activities.user_id
    )
  );
