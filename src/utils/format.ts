/** Human-readable formatting for stats. Metric units. */

/** Seconds → "H:MM:SS" or "MM:SS". */
export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = String(m).padStart(h > 0 ? 2 : 1, '0');
  const ss = String(sec).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

/** Metres → "x.xx km" (or "xxx m" under 1 km). */
export function formatDistance(meters: number): string {
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(2)} km`;
}

/** Just the numeric kilometre value, 2 dp. */
export function formatKm(meters: number): string {
  return (meters / 1000).toFixed(2);
}

/**
 * Pace in seconds-per-km → "M:SS /km".
 * Guards against zero/absurd values before there's meaningful movement.
 */
export function formatPace(secondsPerKm: number): string {
  if (!isFinite(secondsPerKm) || secondsPerKm <= 0 || secondsPerKm > 3600) {
    return '--:--';
  }
  const m = Math.floor(secondsPerKm / 60);
  const s = Math.round(secondsPerKm % 60);
  // Handle rounding that pushes seconds to 60.
  const mm = s === 60 ? m + 1 : m;
  const ss = s === 60 ? 0 : s;
  return `${mm}:${String(ss).padStart(2, '0')}`;
}

/** m/s → km/h string, 1 dp. */
export function formatSpeed(mps: number): string {
  return `${(mps * 3.6).toFixed(1)}`;
}

/** Metres → "xxx m" elevation. */
export function formatElevation(meters: number): string {
  return `${Math.round(meters)}`;
}

/** Format a challenge metric value for display. */
export function formatMetric(
  value: number,
  metric: 'distance' | 'elevation' | 'time'
): string {
  if (metric === 'time') return formatDuration(value);
  if (metric === 'elevation') return `${Math.round(value)} m`;
  return formatDistance(value);
}

export function metricLabel(metric: 'distance' | 'elevation' | 'time'): string {
  return metric === 'time' ? 'Time' : metric === 'elevation' ? 'Elevation' : 'Distance';
}

/** Friendly relative-ish date, e.g. "Today at 08:14" / "16 Aug, 08:14". */
export function formatWhen(epochMs: number): string {
  const d = new Date(epochMs);
  const now = new Date();
  const time = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const sameDay = d.toDateString() === now.toDateString();
  const yest = new Date(now);
  yest.setDate(now.getDate() - 1);
  const isYest = d.toDateString() === yest.toDateString();
  if (sameDay) return `Today at ${time}`;
  if (isYest) return `Yesterday at ${time}`;
  const date = d.toLocaleDateString([], {
    day: 'numeric',
    month: 'short',
  });
  return `${date}, ${time}`;
}
