import { AppState } from 'react-native';
import * as TaskManager from 'expo-task-manager';
import type * as Location from 'expo-location';
import { liveAppend } from '@/db/database';
import { TrackPoint } from '@/types';

/**
 * Background location task. Registered once at app startup (imported from the
 * root layout). Android keeps it alive via a foreground service, so batches of
 * fixes arrive here even while the app is backgrounded or the screen is locked;
 * we append them to the shared live buffer for the UI to read.
 */
export const LOCATION_TASK = 'stridr-location-updates';

type LocationTaskData = { locations: Location.LocationObject[] };

TaskManager.defineTask(LOCATION_TASK, async ({ data, error }) => {
  if (error || !data) return;
  // While the app is active, the foreground watch is the source of truth —
  // skip here to avoid recording each fix twice.
  if (AppState.currentState === 'active') return;
  const { locations } = data as LocationTaskData;
  if (!locations?.length) return;
  const points: TrackPoint[] = locations.map((loc) => ({
    lat: loc.coords.latitude,
    lng: loc.coords.longitude,
    altitude: loc.coords.altitude ?? null,
    t: loc.timestamp,
    speed: loc.coords.speed ?? null,
    accuracy: loc.coords.accuracy ?? null,
  }));
  try {
    await liveAppend(points);
  } catch {
    // Swallow: a dropped batch just means a couple of missing points.
  }
});
