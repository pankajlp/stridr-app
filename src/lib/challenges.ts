import { supabase } from '@/lib/supabase';
import { Activity, SportType } from '@/types';

/**
 * Challenges: time-bound goals. Each athlete's progress is denormalized onto
 * their `challenge_participants` row and recomputed on their own device from
 * their activities, so leaderboards read without touching everyone's activities.
 */

export type ChallengeMetric = 'distance' | 'elevation' | 'time';

export type Challenge = {
  id: string;
  name: string;
  sport: SportType | 'all';
  metric: ChallengeMetric;
  goal: number; // base units: metres / metres / seconds
  startsAt: number;
  endsAt: number;
  creatorId: string;
  createdAt: number;
};

export type ChallengeSummary = Challenge & {
  joined: boolean;
  myProgress: number;
  participantCount: number;
};

export type ChallengeStanding = {
  rank: number;
  userId: string;
  athleteName: string;
  progress: number;
  isMe: boolean;
};

type Row = {
  id: string;
  name: string;
  sport: string;
  metric: string;
  goal: number;
  starts_at: number;
  ends_at: number;
  creator_id: string;
  created_at: number;
};

function mapChallenge(r: Row): Challenge {
  return {
    id: r.id,
    name: r.name,
    sport: r.sport as SportType | 'all',
    metric: r.metric as ChallengeMetric,
    goal: Number(r.goal),
    startsAt: Number(r.starts_at),
    endsAt: Number(r.ends_at),
    creatorId: r.creator_id,
    createdAt: Number(r.created_at),
  };
}

function rid(): string {
  return `chal-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function metricValue(a: Activity, metric: ChallengeMetric): number {
  if (metric === 'elevation') return a.elevationGain;
  if (metric === 'time') return a.movingSeconds;
  return a.distanceMeters;
}

/** Sum a challenge's metric across the athlete's qualifying activities. */
export function computeProgress(challenge: Challenge, activities: Activity[]): number {
  let total = 0;
  for (const a of activities) {
    if (a.startedAt < challenge.startsAt || a.startedAt > challenge.endsAt) continue;
    if (challenge.sport !== 'all' && a.sport !== challenge.sport) continue;
    total += metricValue(a, challenge.metric);
  }
  return total;
}

export async function listChallenges(myId: string): Promise<ChallengeSummary[]> {
  if (!supabase) return [];
  const { data: chs } = await supabase
    .from('challenges')
    .select('*')
    .order('ends_at', { ascending: true });
  const challenges = (chs ?? []).map((c) => mapChallenge(c as Row));
  if (challenges.length === 0) return [];

  const { data: parts } = await supabase
    .from('challenge_participants')
    .select('challenge_id, user_id, progress')
    .in('challenge_id', challenges.map((c) => c.id));

  const countByCh = new Map<string, number>();
  const mineByCh = new Map<string, number>();
  const joinedByCh = new Set<string>();
  for (const p of parts ?? []) {
    countByCh.set(p.challenge_id, (countByCh.get(p.challenge_id) ?? 0) + 1);
    if (p.user_id === myId) {
      mineByCh.set(p.challenge_id, p.progress);
      joinedByCh.add(p.challenge_id);
    }
  }

  return challenges.map((c) => ({
    ...c,
    joined: joinedByCh.has(c.id),
    myProgress: mineByCh.get(c.id) ?? 0,
    participantCount: countByCh.get(c.id) ?? 0,
  }));
}

export async function getChallenge(id: string): Promise<Challenge | null> {
  if (!supabase) return null;
  const { data } = await supabase.from('challenges').select('*').eq('id', id).maybeSingle();
  return data ? mapChallenge(data as Row) : null;
}

export async function getChallengeStandings(
  id: string,
  myId: string
): Promise<ChallengeStanding[]> {
  if (!supabase) return [];
  const { data: parts } = await supabase
    .from('challenge_participants')
    .select('user_id, progress')
    .eq('challenge_id', id)
    .order('progress', { ascending: false });
  const rows = parts ?? [];
  if (rows.length === 0) return [];
  const { data: profiles } = await supabase
    .from('profiles')
    .select('id, display_name')
    .in('id', rows.map((r) => r.user_id));
  const nameById = new Map((profiles ?? []).map((p) => [p.id, p.display_name]));
  return rows.map((r, i) => ({
    rank: i + 1,
    userId: r.user_id,
    athleteName: nameById.get(r.user_id) ?? 'Athlete',
    progress: r.progress,
    isMe: r.user_id === myId,
  }));
}

export async function createChallenge(
  input: Omit<Challenge, 'id' | 'creatorId' | 'createdAt'>,
  userId: string
): Promise<string | null> {
  if (!supabase) return null;
  const id = rid();
  const { error } = await supabase.from('challenges').insert({
    id,
    name: input.name.trim() || 'Challenge',
    sport: input.sport,
    metric: input.metric,
    goal: input.goal,
    starts_at: input.startsAt,
    ends_at: input.endsAt,
    creator_id: userId,
    created_at: Date.now(),
  });
  if (error) throw error;
  return id;
}

/** Join and seed initial progress from existing activities. */
export async function joinChallenge(
  challenge: Challenge,
  activities: Activity[],
  userId: string
): Promise<void> {
  if (!supabase) return;
  const progress = computeProgress(challenge, activities);
  const { error } = await supabase.from('challenge_participants').upsert(
    {
      challenge_id: challenge.id,
      user_id: userId,
      progress,
      joined_at: Date.now(),
    },
    { onConflict: 'challenge_id,user_id' }
  );
  if (error) throw error;
}

export async function leaveChallenge(id: string, userId: string): Promise<void> {
  if (!supabase) return;
  await supabase
    .from('challenge_participants')
    .delete()
    .eq('challenge_id', id)
    .eq('user_id', userId);
}

/** Recompute + save my progress for one challenge (if I've joined it). */
export async function updateMyProgress(
  challenge: Challenge,
  activities: Activity[],
  userId: string
): Promise<number> {
  if (!supabase) return 0;
  const progress = computeProgress(challenge, activities);
  await supabase
    .from('challenge_participants')
    .update({ progress })
    .eq('challenge_id', challenge.id)
    .eq('user_id', userId);
  return progress;
}

/** After saving an activity: refresh progress for every challenge I've joined. */
export async function refreshMyChallengeProgress(
  activities: Activity[],
  userId: string
): Promise<void> {
  if (!supabase) return;
  const { data: mine } = await supabase
    .from('challenge_participants')
    .select('challenge_id')
    .eq('user_id', userId);
  const ids = (mine ?? []).map((m) => m.challenge_id);
  if (ids.length === 0) return;
  const { data: chs } = await supabase.from('challenges').select('*').in('id', ids);
  for (const row of chs ?? []) {
    const challenge = mapChallenge(row as Row);
    await updateMyProgress(challenge, activities, userId);
  }
}
