import { TrackPoint } from '@/types';
import { haversine } from './geo';

/** How close (metres) a GPS fix must pass to a segment endpoint to count. */
const NEAR_M = 30;

type LatLng = { lat: number; lng: number };

/**
 * Does an activity's path cover a segment, and if so how long did it take?
 * Simplified matching: find the closest approach to the segment start, then the
 * closest approach to the segment end that occurs *after* it. The elapsed time
 * between those two fixes is the effort. Returns null if the route doesn't pass
 * near both ends in order. Good enough to demo leaderboards; a production
 * matcher would also verify the path follows the segment in between.
 */
export function matchSegmentEffort(
  activityPath: TrackPoint[],
  segmentPath: LatLng[]
): number | null {
  if (segmentPath.length < 2 || activityPath.length < 2) return null;
  const start = segmentPath[0];
  const end = segmentPath[segmentPath.length - 1];

  let startIdx = -1;
  let bestStart = NEAR_M;
  for (let i = 0; i < activityPath.length; i++) {
    const d = haversine(activityPath[i].lat, activityPath[i].lng, start.lat, start.lng);
    if (d <= bestStart) {
      bestStart = d;
      startIdx = i;
    }
  }
  if (startIdx < 0) return null;

  let endIdx = -1;
  let bestEnd = NEAR_M;
  for (let j = startIdx + 1; j < activityPath.length; j++) {
    const d = haversine(activityPath[j].lat, activityPath[j].lng, end.lat, end.lng);
    if (d <= bestEnd) {
      bestEnd = d;
      endIdx = j;
    }
  }
  if (endIdx < 0) return null;

  const elapsed = (activityPath[endIdx].t - activityPath[startIdx].t) / 1000;
  if (elapsed <= 0) return null;
  return Math.round(elapsed);
}
