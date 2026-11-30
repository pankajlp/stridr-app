import { Activity } from '@/types';
import { formatDistance, formatPace } from '@/utils/format';

export type PersonalRecord = { label: string; value: string; when: number };

/**
 * Personal records derived from activity summaries (no split analysis needed):
 * fastest run pace, longest run, biggest single climb. Only records that exist
 * are returned, most impressive first isn't assumed — order is fixed & stable.
 */
export function computeRecords(activities: Activity[]): PersonalRecord[] {
  const runs = activities.filter((a) => a.sport === 'run' && a.distanceMeters > 0);
  const out: PersonalRecord[] = [];

  // Fastest run pace (seconds per km), over runs of at least 1 km — pace on
  // very short runs is too noisy to count as a record.
  let best: Activity | null = null;
  let bestPace = Infinity;
  for (const a of runs) {
    if (a.distanceMeters < 1000) continue;
    const pace = a.movingSeconds / (a.distanceMeters / 1000);
    if (pace > 0 && pace < bestPace) {
      bestPace = pace;
      best = a;
    }
  }
  if (best) out.push({ label: 'Best pace', value: `${formatPace(bestPace)} /km`, when: best.startedAt });

  // Longest run by distance (any distance).
  const longest = runs.reduce<Activity | null>(
    (m, a) => (!m || a.distanceMeters > m.distanceMeters ? a : m),
    null
  );
  if (longest) out.push({ label: 'Longest run', value: formatDistance(longest.distanceMeters), when: longest.startedAt });

  // Biggest single climb across any sport.
  const climb = activities.reduce<Activity | null>(
    (m, a) => (a.elevationGain > 0 && (!m || a.elevationGain > m.elevationGain) ? a : m),
    null
  );
  if (climb) out.push({ label: 'Biggest climb', value: `${Math.round(climb.elevationGain)} m`, when: climb.startedAt });

  return out;
}
