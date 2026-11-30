import AsyncStorage from '@react-native-async-storage/async-storage';
import { SportType } from '@/types';

/**
 * Small, durable record of the in-progress activity. Stored in AsyncStorage so
 * both the UI and the background task can read it, and so a recording survives
 * the app being backgrounded or killed. Moving time is derived as
 * elapsed − paused, which stays correct even when the JS timer is frozen.
 */
export type RecordingMeta = {
  startedAt: number;
  sport: SportType;
  status: 'recording' | 'paused';
  /** Total paused time already accumulated, in ms. */
  pausedAccumMs: number;
  /** When the current pause began, or null if recording. */
  pauseStartedAt: number | null;
};

const KEY = 'stridr:recording';

export async function getMeta(): Promise<RecordingMeta | null> {
  const raw = await AsyncStorage.getItem(KEY);
  return raw ? (JSON.parse(raw) as RecordingMeta) : null;
}

export async function setMeta(meta: RecordingMeta): Promise<void> {
  await AsyncStorage.setItem(KEY, JSON.stringify(meta));
}

export async function clearMeta(): Promise<void> {
  await AsyncStorage.removeItem(KEY);
}

/** Moving seconds for a session given the current wall-clock time. */
export function movingSecondsFor(meta: RecordingMeta, now = Date.now()): number {
  const elapsed = now - meta.startedAt;
  const pausedNow =
    meta.status === 'paused' && meta.pauseStartedAt
      ? now - meta.pauseStartedAt
      : 0;
  return Math.max(0, (elapsed - meta.pausedAccumMs - pausedNow) / 1000);
}

/** Total elapsed seconds since the session started. */
export function elapsedSecondsFor(meta: RecordingMeta, now = Date.now()): number {
  return Math.max(0, (now - meta.startedAt) / 1000);
}
