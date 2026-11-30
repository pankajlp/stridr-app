import { Share } from 'react-native';
import { Activity, SPORTS } from '@/types';
import { formatDistance, formatDuration, formatPace } from './format';

/** Open the OS share sheet with a human-readable summary of an activity. */
export async function shareActivity(a: Activity, athleteName?: string): Promise<void> {
  const sport = SPORTS.find((s) => s.type === a.sport)?.label ?? 'Activity';
  const pace =
    a.distanceMeters > 0 ? a.movingSeconds / (a.distanceMeters / 1000) : 0;
  const who = athleteName ? `${athleteName} — ` : '';
  const paceStr = a.sport === 'ride' ? '' : ` at ${formatPace(pace)}/km`;
  const message = `${who}${sport} · ${formatDistance(a.distanceMeters)} in ${formatDuration(
    a.movingSeconds
  )}${paceStr} — tracked with Stridr`;
  try {
    await Share.share({ message, title: a.title });
  } catch {
    // user dismissed the sheet
  }
}
