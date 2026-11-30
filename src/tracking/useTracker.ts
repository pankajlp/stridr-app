import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import * as Location from 'expo-location';
import { LiveStats, SportType, TrackPoint } from '@/types';
import { aggregatePath } from '@/utils/geo';
import { liveAppend, liveClear, liveRead } from '@/db/database';
import { LOCATION_TASK } from '@/tracking/backgroundTask';
import {
  clearMeta,
  elapsedSecondsFor,
  getMeta,
  movingSecondsFor,
  RecordingMeta,
  setMeta,
} from '@/tracking/session';
import { palette } from '@/theme';

export type TrackerStatus = 'idle' | 'requesting' | 'recording' | 'paused';
export type PermissionState = 'unknown' | 'granted' | 'denied';

const EMPTY_STATS: LiveStats = {
  distanceMeters: 0,
  movingSeconds: 0,
  elapsedSeconds: 0,
  elevationGain: 0,
  avgPace: 0,
  currentPace: 0,
  currentSpeed: 0,
};

const UPDATE_OPTIONS: Location.LocationOptions = {
  accuracy: Location.Accuracy.BestForNavigation,
  timeInterval: 1000,
  distanceInterval: 3,
};

function toPoint(loc: Location.LocationObject): TrackPoint {
  return {
    lat: loc.coords.latitude,
    lng: loc.coords.longitude,
    altitude: loc.coords.altitude ?? null,
    t: loc.timestamp,
    speed: loc.coords.speed ?? null,
    accuracy: loc.coords.accuracy ?? null,
  };
}

/**
 * Recording lifecycle backed by the shared live buffer.
 *
 * Fixes are produced either by a background location task (dev/production
 * builds — survives screen-lock via a foreground service) or, when that isn't
 * available (Expo Go), by a foreground watch that writes to the same buffer.
 * Either way the UI just polls the buffer + session meta once a second.
 */
export function useTracker() {
  const [status, setStatus] = useState<TrackerStatus>('idle');
  const [permission, setPermission] = useState<PermissionState>('unknown');
  const [path, setPath] = useState<TrackPoint[]>([]);
  const [stats, setStats] = useState<LiveStats>(EMPTY_STATS);
  /** True once the OS accepted background updates (recording survives lock). */
  const [background, setBackground] = useState(false);

  const metaRef = useRef<RecordingMeta | null>(null);
  const statusRef = useRef<TrackerStatus>('idle');
  const modeRef = useRef<'background' | 'foreground' | null>(null);
  const watchRef = useRef<Location.LocationSubscription | null>(null);
  /** Whether this recording is allowed to use background location (user choice). */
  const useBackgroundRef = useRef(true);

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  // ---- location updates: prefer background task, fall back to a watch ----

  const startUpdates = useCallback(async () => {
    // Foreground source: a plain watch that records only while the app is
    // active. Reliable on every platform (and on emulators), and it never
    // double-counts because the background task backs off while active.
    if (!watchRef.current) {
      watchRef.current = await Location.watchPositionAsync(UPDATE_OPTIONS, (loc) => {
        if (AppState.currentState === 'active') void liveAppend([toPoint(loc)]);
      });
    }
    // Respect the user's choice from the disclosure: foreground-only recording
    // never starts the background foreground-service task.
    if (!useBackgroundRef.current) {
      setBackground(false);
      return;
    }
    // Background source: a foreground-service task that keeps recording after
    // the screen locks. Started while the app is foregrounded (Android forbids
    // starting a foreground service from the background).
    try {
      const already = await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK).catch(
        () => false
      );
      if (!already) {
        await Location.startLocationUpdatesAsync(LOCATION_TASK, {
          ...UPDATE_OPTIONS,
          showsBackgroundLocationIndicator: true,
          pausesUpdatesAutomatically: false,
          foregroundService: {
            notificationTitle: 'Stridr is recording',
            notificationBody: 'Tracking your activity',
            notificationColor: palette.orange,
          },
        });
      }
      setBackground(true);
    } catch {
      // No background permission / unsupported → foreground watch still works.
      setBackground(false);
    }
  }, []);

  const stopUpdates = useCallback(async () => {
    watchRef.current?.remove();
    watchRef.current = null;
    try {
      const running = await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK);
      if (running) await Location.stopLocationUpdatesAsync(LOCATION_TASK);
    } catch {
      // already stopped
    }
    modeRef.current = null;
  }, []);

  // ---- per-second refresh of path + derived stats from the buffer ----

  const refresh = useCallback(async () => {
    const meta = metaRef.current;
    if (!meta) return;
    const raw = await liveRead();
    const { distanceMeters, cleanPath, elevationGain } = aggregatePath(raw);
    setPath(cleanPath);

    const now = Date.now();
    const movingSeconds = movingSecondsFor(meta, now);
    const elapsedSeconds = elapsedSecondsFor(meta, now);
    const km = distanceMeters / 1000;
    const avgPace = km > 0.01 ? movingSeconds / km : 0;
    const last = cleanPath[cleanPath.length - 1];
    const speed = last?.speed != null && last.speed >= 0 ? last.speed : 0;
    const currentPace = speed > 0.3 ? 1000 / speed : 0;

    setStats({
      distanceMeters,
      movingSeconds,
      elapsedSeconds,
      elevationGain,
      avgPace,
      currentPace,
      currentSpeed: speed,
    });
  }, []);

  useEffect(() => {
    const id = setInterval(() => {
      if (statusRef.current === 'idle') return;
      void refresh();
    }, 1000);
    return () => clearInterval(id);
  }, [refresh]);

  // ---- recover an in-progress recording (e.g. after backgrounding) ----

  useEffect(() => {
    let active = true;
    (async () => {
      const meta = await getMeta();
      if (!active || !meta) return;
      metaRef.current = meta;
      const running = await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK).catch(
        () => false
      );
      modeRef.current = running ? 'background' : modeRef.current;
      setBackground(running);
      setStatus(meta.status);
      void refresh();
    })();
    return () => {
      active = false;
    };
  }, [refresh]);

  // ---- controls ----

  const start = useCallback(
    async (sport: SportType, opts?: { background?: boolean }) => {
      const useBackground = opts?.background !== false;
      useBackgroundRef.current = useBackground;
      setStatus('requesting');
      const fg = await Location.requestForegroundPermissionsAsync();
      if (fg.status !== 'granted') {
        setPermission('denied');
        setStatus('idle');
        return false;
      }
      setPermission('granted');
      // Background permission is only requested when the user accepted the
      // prominent disclosure (opts.background). Recording still works
      // foreground-only otherwise. Best-effort — the OS flow may defer to Settings.
      if (useBackground) {
        try {
          await Location.requestBackgroundPermissionsAsync();
        } catch {
          // ignore; user can grant later in Settings
        }
      }

      await liveClear();
      const meta: RecordingMeta = {
        startedAt: Date.now(),
        sport,
        status: 'recording',
        pausedAccumMs: 0,
        pauseStartedAt: null,
      };
      metaRef.current = meta;
      await setMeta(meta);
      setPath([]);
      setStats(EMPTY_STATS);

      await startUpdates();
      setStatus('recording');
      return true;
    },
    [startUpdates]
  );

  const pause = useCallback(async () => {
    const meta = metaRef.current;
    if (!meta || statusRef.current !== 'recording') return;
    const updated: RecordingMeta = {
      ...meta,
      status: 'paused',
      pauseStartedAt: Date.now(),
    };
    metaRef.current = updated;
    await setMeta(updated);
    await stopUpdates();
    setStatus('paused');
  }, [stopUpdates]);

  const resume = useCallback(async () => {
    const meta = metaRef.current;
    if (!meta || statusRef.current !== 'paused') return;
    const pausedFor = meta.pauseStartedAt ? Date.now() - meta.pauseStartedAt : 0;
    const updated: RecordingMeta = {
      ...meta,
      status: 'recording',
      pausedAccumMs: meta.pausedAccumMs + pausedFor,
      pauseStartedAt: null,
    };
    metaRef.current = updated;
    await setMeta(updated);
    await startUpdates();
    setStatus('recording');
  }, [startUpdates]);

  /** End recording, returning finalized figures + cleaned path (not yet saved). */
  const stop = useCallback(async () => {
    const meta = metaRef.current;
    await stopUpdates();
    const raw = await liveRead();
    const { distanceMeters, cleanPath, elevationGain } = aggregatePath(raw);
    const now = Date.now();
    const result = {
      path: cleanPath,
      sport: meta?.sport ?? ('run' as SportType),
      startedAt: meta?.startedAt ?? now,
      distanceMeters,
      movingSeconds: meta ? movingSecondsFor(meta, now) : 0,
      elapsedSeconds: meta ? elapsedSecondsFor(meta, now) : 0,
      elevationGain,
    };
    await clearMeta();
    await liveClear();
    metaRef.current = null;
    setStatus('idle');
    setPath([]);
    setStats(EMPTY_STATS);
    return result;
  }, [stopUpdates]);

  return { status, permission, path, stats, background, start, pause, resume, stop };
}
