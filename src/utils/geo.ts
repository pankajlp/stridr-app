import { TrackPoint } from '@/types';

const EARTH_RADIUS_M = 6371000;

/** Great-circle distance between two coordinates, in metres. */
export function haversine(
  aLat: number,
  aLng: number,
  bLat: number,
  bLng: number
): number {
  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const lat1 = toRad(aLat);
  const lat2 = toRad(bLat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Decide whether a fresh sample is trustworthy enough to extend the track.
 * Rejects points with poor accuracy or an implausible speed spike (GPS jitter).
 */
export function isPlausible(prev: TrackPoint, next: TrackPoint): boolean {
  if (next.accuracy != null && next.accuracy > 35) return false;
  const meters = haversine(prev.lat, prev.lng, next.lat, next.lng);
  const seconds = Math.max(0.001, (next.t - prev.t) / 1000);
  const speed = meters / seconds; // m/s
  // 12 m/s ~= 43 km/h — above any human run/ride we care about here.
  if (speed > 12 && meters > 25) return false;
  return true;
}

/** Positive elevation gain across a path, ignoring sub-threshold noise. */
export function elevationGain(path: TrackPoint[], noiseM = 1): number {
  let gain = 0;
  let lastAlt: number | null = null;
  for (const p of path) {
    if (p.altitude == null) continue;
    if (lastAlt != null) {
      const delta = p.altitude - lastAlt;
      if (delta > noiseM) {
        gain += delta;
        lastAlt = p.altitude;
      } else if (delta < -noiseM) {
        lastAlt = p.altitude;
      }
    } else {
      lastAlt = p.altitude;
    }
  }
  return gain;
}

/** Sum of segment distances across the whole path, in metres. */
export function pathDistance(path: TrackPoint[]): number {
  let d = 0;
  for (let i = 1; i < path.length; i++) {
    d += haversine(path[i - 1].lat, path[i - 1].lng, path[i].lat, path[i].lng);
  }
  return d;
}

/**
 * Walk a raw point stream, dropping implausible fixes (GPS jitter / poor
 * accuracy) and summing distance over what remains. Used to turn the live
 * buffer into trustworthy stats and a clean saved path.
 */
export function aggregatePath(raw: TrackPoint[]): {
  distanceMeters: number;
  cleanPath: TrackPoint[];
  elevationGain: number;
} {
  const cleanPath: TrackPoint[] = [];
  let distance = 0;
  for (const p of raw) {
    const prev = cleanPath[cleanPath.length - 1];
    if (!prev) {
      cleanPath.push(p);
      continue;
    }
    if (!isPlausible(prev, p)) continue;
    distance += haversine(prev.lat, prev.lng, p.lat, p.lng);
    cleanPath.push(p);
  }
  return { distanceMeters: distance, cleanPath, elevationGain: elevationGain(cleanPath) };
}

/** Bounding box of a path as [south, west, north, east]. */
export function bounds(
  path: { lat: number; lng: number }[]
): [number, number, number, number] | null {
  if (path.length === 0) return null;
  let s = path[0].lat;
  let n = path[0].lat;
  let w = path[0].lng;
  let e = path[0].lng;
  for (const p of path) {
    s = Math.min(s, p.lat);
    n = Math.max(n, p.lat);
    w = Math.min(w, p.lng);
    e = Math.max(e, p.lng);
  }
  return [s, w, n, e];
}
