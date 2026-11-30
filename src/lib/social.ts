import { supabase, RemoteActivity } from '@/lib/supabase';
import { getBlockedIds } from '@/lib/safety';
import { Activity, SportType, TrackPoint } from '@/types';

/**
 * Social layer over Supabase: profiles, follows, kudos, and the feed. Every
 * function no-ops gracefully (returns empty / false) when Supabase isn't
 * configured or nobody is signed in, so callers don't need to guard.
 */

export type Profile = { id: string; displayName: string };

export type AthleteRow = Profile & { isFollowing: boolean; isMe: boolean };

/** An activity as shown in the social feed. */
export type FeedActivity = Activity & {
  athleteId: string;
  athleteName: string;
  isMine: boolean;
  kudosCount: number;
  kudoedByMe: boolean;
  commentCount: number;
};

export type Comment = {
  id: string;
  activityId: string;
  userId: string;
  authorName: string;
  body: string;
  createdAt: number;
  isMine: boolean;
};

function mapActivity(r: RemoteActivity): Activity {
  return {
    id: r.id,
    sport: r.sport as SportType,
    title: r.title,
    startedAt: Number(r.started_at),
    movingSeconds: Number(r.moving_seconds),
    elapsedSeconds: Number(r.elapsed_seconds),
    distanceMeters: Number(r.distance_meters),
    elevationGain: Number(r.elevation_gain),
    path: (Array.isArray(r.path) ? r.path : []) as TrackPoint[],
    photos: Array.isArray(r.photos) ? (r.photos as string[]) : [],
  };
}

/** Create the signed-in user's profile row if it doesn't exist yet. */
export async function ensureProfile(userId: string, displayName: string): Promise<void> {
  if (!supabase) return;
  const { data } = await supabase
    .from('profiles')
    .select('id')
    .eq('id', userId)
    .maybeSingle();
  if (!data) {
    await supabase
      .from('profiles')
      .insert({ id: userId, display_name: displayName, created_at: Date.now() });
  }
}

export async function getProfile(userId: string): Promise<Profile | null> {
  if (!supabase) return null;
  const { data } = await supabase
    .from('profiles')
    .select('id, display_name')
    .eq('id', userId)
    .maybeSingle();
  return data ? { id: data.id, displayName: data.display_name } : null;
}

export async function updateDisplayName(userId: string, name: string): Promise<void> {
  if (!supabase) return;
  await supabase.from('profiles').update({ display_name: name }).eq('id', userId);
}

/** All other athletes, flagged with whether the current user follows them.
 *  Blocked athletes are omitted. */
export async function listAthletes(myId: string): Promise<AthleteRow[]> {
  if (!supabase) return [];
  const [{ data: profiles }, { data: follows }, blocked] = await Promise.all([
    supabase.from('profiles').select('id, display_name').order('display_name'),
    supabase.from('follows').select('following_id').eq('follower_id', myId),
    getBlockedIds(myId),
  ]);
  const followingIds = new Set((follows ?? []).map((f) => f.following_id));
  return (profiles ?? [])
    .filter((p) => !blocked.has(p.id))
    .map((p) => ({
      id: p.id,
      displayName: p.display_name,
      isFollowing: followingIds.has(p.id),
      isMe: p.id === myId,
    }));
}

export async function follow(myId: string, targetId: string): Promise<void> {
  if (!supabase) return;
  await supabase
    .from('follows')
    .insert({ follower_id: myId, following_id: targetId, created_at: Date.now() });
}

export async function unfollow(myId: string, targetId: string): Promise<void> {
  if (!supabase) return;
  await supabase
    .from('follows')
    .delete()
    .eq('follower_id', myId)
    .eq('following_id', targetId);
}

/**
 * The home feed: the current user's activities plus those of athletes they
 * follow (row-level security enforces which rows are visible), decorated with
 * athlete names and kudos. Fetched in a few queries and stitched client-side.
 */
export async function getFeed(myId: string): Promise<FeedActivity[]> {
  if (!supabase) return [];
  const [{ data: acts, error }, blocked] = await Promise.all([
    supabase
      .from('activities')
      .select('*')
      .eq('deleted', false)
      .order('started_at', { ascending: false })
      .limit(50),
    getBlockedIds(myId),
  ]);
  if (error || !acts || acts.length === 0) return [];

  // RLS also hides blocked athletes server-side; this filters client-side too
  // (defence in depth, and immediate even before the block edge propagates).
  const rows = (acts as RemoteActivity[]).filter((r) => !blocked.has(r.user_id));
  const userIds = [...new Set(rows.map((r) => r.user_id))];
  const activityIds = rows.map((r) => r.id);

  const [{ data: profiles }, { data: kudos }, { data: comments }] = await Promise.all([
    supabase.from('profiles').select('id, display_name').in('id', userIds),
    supabase.from('kudos').select('activity_id, user_id').in('activity_id', activityIds),
    supabase.from('comments').select('activity_id').in('activity_id', activityIds),
  ]);

  const nameById = new Map((profiles ?? []).map((p) => [p.id, p.display_name]));
  const kudosByActivity = new Map<string, string[]>();
  for (const k of kudos ?? []) {
    const list = kudosByActivity.get(k.activity_id) ?? [];
    list.push(k.user_id);
    kudosByActivity.set(k.activity_id, list);
  }
  const commentCountByActivity = new Map<string, number>();
  for (const c of comments ?? []) {
    commentCountByActivity.set(c.activity_id, (commentCountByActivity.get(c.activity_id) ?? 0) + 1);
  }

  return rows.map((r) => {
    const likers = kudosByActivity.get(r.id) ?? [];
    return {
      ...mapActivity(r),
      athleteId: r.user_id,
      athleteName: nameById.get(r.user_id) ?? 'Athlete',
      isMine: r.user_id === myId,
      kudosCount: likers.length,
      kudoedByMe: likers.includes(myId),
      commentCount: commentCountByActivity.get(r.id) ?? 0,
    };
  });
}

/** A followed or own activity with author/social metadata for the detail view. */
export async function getRemoteActivity(
  activityId: string,
  myId: string
): Promise<FeedActivity | null> {
  if (!supabase) return null;
  const { data: row, error } = await supabase
    .from('activities')
    .select('*')
    .eq('id', activityId)
    .eq('deleted', false)
    .maybeSingle();
  if (error || !row) return null;

  const activity = row as RemoteActivity;
  const [{ data: profile }, kudos, { data: comments }] = await Promise.all([
    supabase
      .from('profiles')
      .select('display_name')
      .eq('id', activity.user_id)
      .maybeSingle(),
    getKudos(activityId, myId),
    supabase.from('comments').select('id').eq('activity_id', activityId),
  ]);

  return {
    ...mapActivity(activity),
    athleteId: activity.user_id,
    athleteName: profile?.display_name ?? 'Athlete',
    isMine: activity.user_id === myId,
    kudosCount: kudos.count,
    kudoedByMe: kudos.mine,
    commentCount: comments?.length ?? 0,
  };
}

/** Comments on an activity, oldest first, with author names. */
export async function getComments(activityId: string, myId: string): Promise<Comment[]> {
  if (!supabase) return [];
  const [{ data }, blocked] = await Promise.all([
    supabase
      .from('comments')
      .select('id, activity_id, user_id, body, created_at')
      .eq('activity_id', activityId)
      .order('created_at', { ascending: true }),
    getBlockedIds(myId),
  ]);
  const rows = (data ?? []).filter((r) => !blocked.has(r.user_id));
  if (rows.length === 0) return [];
  const userIds = [...new Set(rows.map((r) => r.user_id))];
  const { data: profiles } = await supabase
    .from('profiles')
    .select('id, display_name')
    .in('id', userIds);
  const nameById = new Map((profiles ?? []).map((p) => [p.id, p.display_name]));
  return rows.map((r) => ({
    id: r.id,
    activityId: r.activity_id,
    userId: r.user_id,
    authorName: nameById.get(r.user_id) ?? 'Athlete',
    body: r.body,
    createdAt: Number(r.created_at),
    isMine: r.user_id === myId,
  }));
}

export async function addComment(
  activityId: string,
  myId: string,
  body: string
): Promise<void> {
  if (!supabase) return;
  const id = `cmt-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  await supabase.from('comments').insert({
    id,
    activity_id: activityId,
    user_id: myId,
    body: body.trim(),
    created_at: Date.now(),
  });
}

export async function deleteComment(id: string): Promise<void> {
  if (!supabase) return;
  await supabase.from('comments').delete().eq('id', id);
}

export type Notification = {
  id: string;
  kind: 'kudos' | 'comment' | 'follow';
  actorName: string;
  activityTitle?: string;
  activityId?: string;
  createdAt: number;
};

/**
 * Activity notifications derived from existing tables: kudos and comments other
 * athletes leave on your activities, plus new followers. No dedicated backend —
 * stitched client-side and de-duplicated of blocked users.
 */
export async function getNotifications(myId: string): Promise<Notification[]> {
  if (!supabase || !myId) return [];
  const [{ data: myActs }, blocked] = await Promise.all([
    supabase.from('activities').select('id, title').eq('user_id', myId).eq('deleted', false),
    getBlockedIds(myId),
  ]);
  const myActIds = (myActs ?? []).map((a) => a.id);
  const titleById = new Map((myActs ?? []).map((a) => [a.id, a.title as string]));

  const [kudosRes, commentsRes, followsRes] = await Promise.all([
    myActIds.length
      ? supabase.from('kudos').select('activity_id, user_id, created_at').in('activity_id', myActIds)
      : Promise.resolve({ data: [] as any[] }),
    myActIds.length
      ? supabase.from('comments').select('id, activity_id, user_id, created_at').in('activity_id', myActIds)
      : Promise.resolve({ data: [] as any[] }),
    supabase.from('follows').select('follower_id, created_at').eq('following_id', myId),
  ]);

  const raw: (Notification & { userId: string })[] = [];
  for (const k of kudosRes.data ?? []) {
    if (k.user_id === myId) continue;
    raw.push({
      id: `k-${k.activity_id}-${k.user_id}`,
      kind: 'kudos',
      userId: k.user_id,
      actorName: 'Athlete',
      activityId: k.activity_id,
      activityTitle: titleById.get(k.activity_id),
      createdAt: Number(k.created_at),
    });
  }
  for (const c of commentsRes.data ?? []) {
    if (c.user_id === myId) continue;
    raw.push({
      id: `c-${c.id}`,
      kind: 'comment',
      userId: c.user_id,
      actorName: 'Athlete',
      activityId: c.activity_id,
      activityTitle: titleById.get(c.activity_id),
      createdAt: Number(c.created_at),
    });
  }
  for (const f of followsRes.data ?? []) {
    raw.push({
      id: `f-${f.follower_id}`,
      kind: 'follow',
      userId: f.follower_id,
      actorName: 'Athlete',
      createdAt: Number(f.created_at),
    });
  }

  const visible = raw.filter((n) => !blocked.has(n.userId));
  if (visible.length === 0) return [];

  const actorIds = [...new Set(visible.map((n) => n.userId))];
  const { data: profiles } = await supabase
    .from('profiles')
    .select('id, display_name')
    .in('id', actorIds);
  const nameById = new Map((profiles ?? []).map((p) => [p.id, p.display_name]));

  return visible
    .map(({ userId, ...n }) => ({ ...n, actorName: nameById.get(userId) ?? 'Athlete' }))
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 50);
}

/** Kudos count + whether I've given kudos, for a single activity. */
export async function getKudos(
  activityId: string,
  myId: string
): Promise<{ count: number; mine: boolean }> {
  if (!supabase) return { count: 0, mine: false };
  const { data } = await supabase
    .from('kudos')
    .select('user_id')
    .eq('activity_id', activityId);
  const likers = (data ?? []).map((k) => k.user_id);
  return { count: likers.length, mine: likers.includes(myId) };
}

/** Add or remove the current user's kudos on an activity. */
export async function setKudos(
  activityId: string,
  myId: string,
  on: boolean
): Promise<void> {
  if (!supabase) return;
  if (on) {
    await supabase
      .from('kudos')
      .insert({ activity_id: activityId, user_id: myId, created_at: Date.now() });
  } else {
    await supabase
      .from('kudos')
      .delete()
      .eq('activity_id', activityId)
      .eq('user_id', myId);
  }
}
