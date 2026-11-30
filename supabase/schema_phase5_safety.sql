-- Stridr — Phase 5 schema: user safety (blocks + reports).
-- Run once in your Supabase project (SQL Editor). Safe to re-run.
-- Assumes Phase 2/3 schema (activities, profiles, follows, comments) is applied.
--
-- This backs the in-app "Report" and "Block" moderation controls required for
-- apps with user-generated content.

-- ── Blocks ───────────────────────────────────────────────────────────────────
-- blocker_id has blocked blocked_id. The relationship is enforced both ways for
-- visibility: neither party sees the other's activities once a block exists.
create table if not exists public.blocks (
  blocker_id uuid   not null references auth.users (id) on delete cascade,
  blocked_id uuid   not null references auth.users (id) on delete cascade,
  created_at bigint not null,
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

create index if not exists blocks_blocked_idx on public.blocks (blocked_id);

alter table public.blocks enable row level security;

-- You can read, create and remove only your own block edges.
drop policy if exists "blocks - read own" on public.blocks;
create policy "blocks - read own" on public.blocks
  for select using (auth.uid() = blocker_id);

drop policy if exists "blocks - create own" on public.blocks;
create policy "blocks - create own" on public.blocks
  for insert with check (auth.uid() = blocker_id);

drop policy if exists "blocks - delete own" on public.blocks;
create policy "blocks - delete own" on public.blocks
  for delete using (auth.uid() = blocker_id);

-- ── Reports ──────────────────────────────────────────────────────────────────
-- A report a user files against an activity, comment or another user. Only the
-- reporter can read their own reports; moderation review happens out-of-band in
-- the Supabase dashboard (or a future admin tool).
create table if not exists public.reports (
  id               text   primary key,
  reporter_id      uuid   not null references auth.users (id) on delete cascade,
  target_type      text   not null check (target_type in ('activity', 'comment', 'user')),
  target_id        text   not null,
  reported_user_id uuid   references auth.users (id) on delete set null,
  reason           text   not null,
  created_at       bigint not null
);

create index if not exists reports_target_idx on public.reports (target_type, target_id);

alter table public.reports enable row level security;

drop policy if exists "reports - create own" on public.reports;
create policy "reports - create own" on public.reports
  for insert with check (auth.uid() = reporter_id);

drop policy if exists "reports - read own" on public.reports;
create policy "reports - read own" on public.reports
  for select using (auth.uid() = reporter_id);

-- ── Activity visibility with blocks ──────────────────────────────────────────
-- Extend the Phase-3 "own or followed" read policy so blocked relationships hide
-- activities in BOTH directions (I don't see people I blocked, and people who
-- blocked me don't see mine). Writes stay owner-only (unchanged).
drop policy if exists "activities - select own or followed" on public.activities;
create policy "activities - select own or followed" on public.activities
  for select using (
    (
      auth.uid() = user_id
      or exists (
        select 1 from public.follows f
        where f.follower_id = auth.uid() and f.following_id = activities.user_id
      )
    )
    and not exists (
      select 1 from public.blocks b
      where (b.blocker_id = auth.uid() and b.blocked_id = activities.user_id)
         or (b.blocker_id = activities.user_id and b.blocked_id = auth.uid())
    )
  );
