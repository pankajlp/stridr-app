import { supabase } from '@/lib/supabase';
import { Activity, SportType, TrackPoint } from '@/types';
import { haversine } from '@/utils/geo';
import { matchSegmentEffort } from '@/utils/segmentMatch';

/**
 * Segments & leaderboards. A segment is a named stretch of route; when an
 * activity covers it, we record the athlete's time (an "effort") and rank
 * everyone. Matching runs on-device; efforts and rankings live in Supabase.
 */

export type LatLng = { lat: number; lng: number };

export type Segment = {
  id: string;
  name: string;
  sport: SportType;
  distanceMeters: number;
  path: LatLng[];
  creatorId: string;
  createdAt: number;
};

export type SegmentSummary = Segment & {
  effortCount: number;
  myBestSeconds: number | null;
};

export type LeaderboardRow = {
  rank: number;
  userId: string;
  athleteName: string;
  seconds: number;
  isMe: boolean;
};

function pathDistance(path: LatLng[]): number {
  let d = 0;
  for (let i = 1; i < path.length; i++) {
    d += haversine(path[i - 1].lat, path[i - 1].lng, path[i].lat, path[i].lng);
  }
  return d;
}

function rid(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

type SegRow = {
  id: string;
  name: string;
  sport: string;
  distance_meters: number;
  path: unknown;
  creator_id: string;
  created_at: number;
};

function mapSegment(r: SegRow): Segment {
  return {
    id: r.id,
    name: r.name,
    sport: r.sport as SportType,
    distanceMeters: Number(r.distance_meters),
    path: (Array.isArray(r.path) ? r.path : []) as LatLng[],
    creatorId: r.creator_id,
    createdAt: Number(r.created_at),
  };
}

/** Create a segment from an activity's route, then record the creator's effort. */
export async function createSegment(
  name: string,
  sport: SportType,
  activityPath: TrackPoint[],
  userId: string
): Promise<string | null> {
  if (!supabase) return null;
  const path: LatLng[] = activityPath.map((p) => ({ lat: p.lat, lng: p.lng }));
  if (path.length < 2) return null;
  const id = rid('seg');
  const { error } = await supabase.from('segments').insert({
    id,
    name: name.trim() || 'Segment',
    creator_id: userId,
    sport,
    distance_meters: pathDistance(path),
    path,
    created_at: Date.now(),
  });
  if (error) throw error;
  return id;
}

export async function getSegment(id: string): Promise<Segment | null> {
  if (!supabase) return null;
  const { data } = await supabase.from('segments').select('*').eq('id', id).maybeSingle();
  return data ? mapSegment(data as SegRow) : null;
}

/** All segments with effort counts and the current user's best time. */
export async function listSegments(myId: string): Promise<SegmentSummary[]> {
  if (!supabase) return [];
  const { data: segs } = await supabase
    .from('segments')
    .select('*')
    .order('created_at', { ascending: false });
  const segments = (segs ?? []).map((s) => mapSegment(s as SegRow));
  if (segments.length === 0) return [];

  const { data: efforts } = await supabase
    .from('segment_efforts')
    .select('segment_id, user_id, elapsed_seconds')
    .in('segment_id', segments.map((s) => s.id));

  const countBySeg = new Map<string, Set<string>>();
  const myBestBySeg = new Map<string, number>();
  for (const e of efforts ?? []) {
    const set = countBySeg.get(e.segment_id) ?? new Set<string>();
    set.add(e.user_id);
    countBySeg.set(e.segment_id, set);
    if (e.user_id === myId) {
      const prev = myBestBySeg.get(e.segment_id);
      if (prev == null || e.elapsed_seconds < prev) {
        myBestBySeg.set(e.segment_id, e.elapsed_seconds);
      }
    }
  }

  return segments.map((s) => ({
    ...s,
    effortCount: countBySeg.get(s.id)?.size ?? 0,
    myBestSeconds: myBestBySeg.get(s.id) ?? null,
  }));
}

/** Ranked leaderboard: each athlete's best effort on a segment, fastest first. */
export async function getLeaderboard(
  segmentId: string,
  myId: string
): Promise<LeaderboardRow[]> {
  if (!supabase) return [];
  const { data: efforts } = await supabase
    .from('segment_efforts')
    .select('user_id, elapsed_seconds')
    .eq('segment_id', segmentId)
    .order('elapsed_seconds', { ascending: true });

  // Best per athlete.
  const bestByUser = new Map<string, number>();
  for (const e of efforts ?? []) {
    if (!bestByUser.has(e.user_id)) bestByUser.set(e.user_id, e.elapsed_seconds);
  }
  const userIds = [...bestByUser.keys()];
  if (userIds.length === 0) return [];

  const { data: profiles } = await supabase
    .from('profiles')
    .select('id, display_name')
    .in('id', userIds);
  const nameById = new Map((profiles ?? []).map((p) => [p.id, p.display_name]));

  return [...bestByUser.entries()]
    .sort((a, b) => a[1] - b[1])
    .map(([userId, seconds], i) => ({
      rank: i + 1,
      userId,
      athleteName: nameById.get(userId) ?? 'Athlete',
      seconds,
      isMe: userId === myId,
    }));
}

async function insertEfforts(
  rows: {
    id: string;
    segment_id: string;
    user_id: string;
    activity_id: string;
    elapsed_seconds: number;
    created_at: number;
  }[]
): Promise<number> {
  if (!supabase || rows.length === 0) return 0;
  const { error } = await supabase
    .from('segment_efforts')
    .upsert(rows, { onConflict: 'segment_id,activity_id', ignoreDuplicates: true });
  if (error) throw error;
  return rows.length;
}

/** Match a freshly saved activity against every segment; record any efforts. */
export async function recordEffortsForActivity(
  activity: Activity,
  userId: string
): Promise<number> {
  if (!supabase) return 0;
  const { data: segs } = await supabase.from('segments').select('*');
  const segments = (segs ?? []).map((s) => mapSegment(s as SegRow));
  const rows = [];
  for (const seg of segments) {
    const seconds = matchSegmentEffort(activity.path, seg.path);
    if (seconds != null) {
      rows.push({
        id: rid('eff'),
        segment_id: seg.id,
        user_id: userId,
        activity_id: activity.id,
        elapsed_seconds: seconds,
        created_at: Date.now(),
      });
    }
  }
  return insertEfforts(rows);
}

/** Match a new segment against the user's existing activities; record efforts. */
export async function recordEffortsForSegment(
  segmentId: string,
  segmentPath: LatLng[],
  activities: Activity[],
  userId: string
): Promise<number> {
  const rows = [];
  for (const a of activities) {
    const seconds = matchSegmentEffort(a.path, segmentPath);
    if (seconds != null) {
      rows.push({
        id: rid('eff'),
        segment_id: segmentId,
        user_id: userId,
        activity_id: a.id,
        elapsed_seconds: seconds,
        created_at: Date.now(),
      });
    }
  }
  return insertEfforts(rows);
}
