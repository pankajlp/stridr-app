/** Shared domain types for activities and GPS tracking. */

export type SportType = 'run' | 'ride' | 'walk' | 'hike';

/** A single recorded GPS sample. */
export type TrackPoint = {
  lat: number;
  lng: number;
  /** Metres above sea level, if available. */
  altitude: number | null;
  /** Epoch milliseconds. */
  t: number;
  /** Instantaneous speed in m/s, if the OS provided it. */
  speed: number | null;
  /** Horizontal accuracy radius in metres (lower is better). */
  accuracy: number | null;
};

/** A saved workout. */
export type Activity = {
  id: string;
  sport: SportType;
  title: string;
  /** Epoch ms when recording started. */
  startedAt: number;
  /** Active (non-paused) duration in seconds. */
  movingSeconds: number;
  /** Total elapsed time in seconds. */
  elapsedSeconds: number;
  /** Distance in metres. */
  distanceMeters: number;
  /** Cumulative positive elevation change in metres. */
  elevationGain: number;
  /** Full recorded route. */
  path: TrackPoint[];
  /** Local or remote image URIs attached to the activity. */
  photos?: string[];
};

/** Live figures surfaced on the record screen. */
export type LiveStats = {
  distanceMeters: number;
  movingSeconds: number;
  elapsedSeconds: number;
  elevationGain: number;
  /** Overall average pace, seconds per km. */
  avgPace: number;
  /** Recent pace, seconds per km. */
  currentPace: number;
  /** Current speed, m/s. */
  currentSpeed: number;
};

/** `mci` is a MaterialCommunityIcons glyph name; `icon` is an emoji fallback. */
export const SPORTS: {
  type: SportType;
  label: string;
  icon: string;
  mci: string;
}[] = [
  { type: 'run', label: 'Run', icon: '🏃', mci: 'run' },
  { type: 'ride', label: 'Ride', icon: '🚴', mci: 'bike' },
  { type: 'walk', label: 'Walk', icon: '🚶', mci: 'walk' },
  { type: 'hike', label: 'Hike', icon: '🥾', mci: 'hiking' },
];

export function sportGlyph(sport: SportType): string {
  return SPORTS.find((s) => s.type === sport)?.mci ?? 'run';
}
