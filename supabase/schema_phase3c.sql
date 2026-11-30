-- Stridr — Phase 3c schema: challenges and clubs.
-- Run once in your Supabase SQL Editor. Requires the earlier schema files.

-- ── Challenges ─────────────────────────────────────────────────────────────
-- A time-bound goal, e.g. "Run 50 km in August". `metric` is one of
-- distance | elevation | time; `goal` is in base units (metres / metres /
-- seconds). `sport` is a SportType or 'all'.
create table if not exists public.challenges (
  id         text primary key,
  name       text not null,
  sport      text not null default 'all',
  metric     text not null default 'distance',
  goal       double precision not null,
  starts_at  bigint not null,
  ends_at    bigint not null,
  creator_id uuid not null references auth.users (id) on delete cascade,
  created_at bigint not null
);

alter table public.challenges enable row level security;

drop policy if exists "challenges - read all" on public.challenges;
create policy "challenges - read all" on public.challenges
  for select using (auth.role() = 'authenticated');

drop policy if exists "challenges - create own" on public.challenges;
create policy "challenges - create own" on public.challenges
  for insert with check (auth.uid() = creator_id);

drop policy if exists "challenges - delete own" on public.challenges;
create policy "challenges - delete own" on public.challenges
  for delete using (auth.uid() = creator_id);

-- Participation + denormalized progress (in the challenge's metric base units),
-- updated by each athlete's own device as they log activities.
create table if not exists public.challenge_participants (
  challenge_id text not null references public.challenges (id) on delete cascade,
  user_id      uuid not null references auth.users (id) on delete cascade,
  progress     double precision not null default 0,
  joined_at    bigint not null,
  primary key (challenge_id, user_id)
);

create index if not exists cparts_challenge_idx
  on public.challenge_participants (challenge_id, progress desc);

alter table public.challenge_participants enable row level security;

drop policy if exists "cparts - read all" on public.challenge_participants;
create policy "cparts - read all" on public.challenge_participants
  for select using (auth.role() = 'authenticated');

drop policy if exists "cparts - join self" on public.challenge_participants;
create policy "cparts - join self" on public.challenge_participants
  for insert with check (auth.uid() = user_id);

drop policy if exists "cparts - update self" on public.challenge_participants;
create policy "cparts - update self" on public.challenge_participants
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "cparts - leave self" on public.challenge_participants;
create policy "cparts - leave self" on public.challenge_participants
  for delete using (auth.uid() = user_id);

-- ── Clubs ──────────────────────────────────────────────────────────────────
create table if not exists public.clubs (
  id          text primary key,
  name        text not null,
  description text not null default '',
  sport       text not null default 'all',
  creator_id  uuid not null references auth.users (id) on delete cascade,
  created_at  bigint not null
);

alter table public.clubs enable row level security;

drop policy if exists "clubs - read all" on public.clubs;
create policy "clubs - read all" on public.clubs
  for select using (auth.role() = 'authenticated');

drop policy if exists "clubs - create own" on public.clubs;
create policy "clubs - create own" on public.clubs
  for insert with check (auth.uid() = creator_id);

drop policy if exists "clubs - delete own" on public.clubs;
create policy "clubs - delete own" on public.clubs
  for delete using (auth.uid() = creator_id);

create table if not exists public.club_members (
  club_id   text not null references public.clubs (id) on delete cascade,
  user_id   uuid not null references auth.users (id) on delete cascade,
  joined_at bigint not null,
  primary key (club_id, user_id)
);

create index if not exists cmembers_club_idx on public.club_members (club_id);

alter table public.club_members enable row level security;

drop policy if exists "cmembers - read all" on public.club_members;
create policy "cmembers - read all" on public.club_members
  for select using (auth.role() = 'authenticated');

drop policy if exists "cmembers - join self" on public.club_members;
create policy "cmembers - join self" on public.club_members
  for insert with check (auth.uid() = user_id);

drop policy if exists "cmembers - leave self" on public.club_members;
create policy "cmembers - leave self" on public.club_members
  for delete using (auth.uid() = user_id);
