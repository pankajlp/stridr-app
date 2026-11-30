import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase, RemoteActivity } from '@/lib/supabase';
import {
  getDirtyRows,
  markClean,
  upsertFromRemote,
  SyncRow,
} from '@/db/database';
import { TrackPoint } from '@/types';

/**
 * Two-way sync between local SQLite and the Supabase `activities` table.
 * Strategy: push all dirty local rows, then pull everything changed on the
 * server since our last successful pull. Conflicts resolve by last-write-wins
 * on `updatedAt` (handled in db.upsertFromRemote).
 */

const lastPullKey = (userId: string) => `stridr:lastPull:${userId}`;

function toRemote(row: SyncRow, userId: string): RemoteActivity {
  return {
    id: row.id,
    user_id: userId,
    sport: row.sport,
    title: row.title,
    started_at: row.startedAt,
    moving_seconds: Math.round(row.movingSeconds),
    elapsed_seconds: Math.round(row.elapsedSeconds),
    distance_meters: row.distanceMeters,
    elevation_gain: row.elevationGain,
    path: row.path,
    photos: row.photos ?? [],
    updated_at: row.updatedAt,
    deleted: row.deleted,
  };
}

function fromRemote(r: RemoteActivity): SyncRow {
  return {
    id: r.id,
    sport: r.sport as SyncRow['sport'],
    title: r.title,
    startedAt: Number(r.started_at),
    movingSeconds: Number(r.moving_seconds),
    elapsedSeconds: Number(r.elapsed_seconds),
    distanceMeters: Number(r.distance_meters),
    elevationGain: Number(r.elevation_gain),
    path: (Array.isArray(r.path) ? r.path : []) as TrackPoint[],
    photos: Array.isArray(r.photos) ? (r.photos as string[]) : [],
    updatedAt: Number(r.updated_at),
    deleted: Boolean(r.deleted),
  };
}

export type SyncResult = {
  pushed: number;
  pulled: number;
};

/** Push local dirty rows to Supabase. */
async function push(userId: string): Promise<number> {
  if (!supabase) return 0;
  const dirty = await getDirtyRows();
  if (dirty.length === 0) return 0;
  const payload = dirty.map((r) => toRemote(r, userId));
  const { error } = await supabase
    .from('activities')
    .upsert(payload, { onConflict: 'id' });
  if (error) throw error;
  await markClean(dirty.map((r) => r.id));
  return dirty.length;
}

/** Pull rows changed on the server since the last pull. */
async function pull(userId: string): Promise<number> {
  if (!supabase) return 0;
  const lastRaw = await AsyncStorage.getItem(lastPullKey(userId));
  const last = lastRaw ? Number(lastRaw) : 0;
  const { data, error } = await supabase
    .from('activities')
    .select('*')
    .eq('user_id', userId)
    .gt('updated_at', last)
    .order('updated_at', { ascending: true });
  if (error) throw error;
  const rows = (data ?? []) as RemoteActivity[];
  let changed = 0;
  let maxSeen = last;
  for (const r of rows) {
    const local = fromRemote(r);
    if (await upsertFromRemote(local)) changed++;
    maxSeen = Math.max(maxSeen, local.updatedAt);
  }
  if (rows.length > 0) {
    await AsyncStorage.setItem(lastPullKey(userId), String(maxSeen));
  }
  return changed;
}

/**
 * Full sync cycle. Safe to call on login, after saving, or from a manual
 * "Sync now" button. No-op when Supabase isn't configured or nobody's signed in.
 */
export async function syncNow(userId: string | undefined): Promise<SyncResult> {
  if (!supabase || !userId) return { pushed: 0, pulled: 0 };
  const pushed = await push(userId);
  const pulled = await pull(userId);
  return { pushed, pulled };
}
