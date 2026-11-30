import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/useTheme';
import { mono, radius, shadow, spacing } from '@/theme';
import { formatDistance } from '@/utils/format';

type ActivityLike = { startedAt: number; distanceMeters: number };

const DAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

/** Midnight Monday of the week containing `ts`. */
function startOfWeek(ts: number): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  const dow = (d.getDay() + 6) % 7; // 0 = Monday
  d.setDate(d.getDate() - dow);
  return d.getTime();
}

/**
 * "THIS WEEK" summary: total distance, session count, and a Mon–Sun bar strip.
 * So even three activities read as progress. Bars use the accent only for days
 * with a session — orange stays reserved for the live thing.
 */
export function WeekStrip({ activities }: { activities: ActivityLike[] }) {
  const t = useTheme();

  const week = useMemo(() => {
    const weekStart = startOfWeek(Date.now());
    const perDay = new Array(7).fill(0);
    let total = 0;
    let sessions = 0;
    for (const a of activities) {
      if (a.startedAt < weekStart) continue;
      const day = Math.floor((a.startedAt - weekStart) / 86400000);
      if (day < 0 || day > 6) continue;
      perDay[day] += a.distanceMeters;
      total += a.distanceMeters;
      sessions += 1;
    }
    const max = Math.max(...perDay, 1);
    return { perDay, total, sessions, max };
  }, [activities]);

  return (
    <View style={[styles.card, { backgroundColor: t.surface, borderColor: t.border }]}>
      <Text style={[styles.label, { color: t.textMuted }]}>THIS WEEK</Text>
      <Text style={[styles.summary, { color: t.text }]}>
        {formatDistance(week.total)}
        <Text style={{ color: t.textMuted, fontWeight: '700' }}>
          {`  ·  ${week.sessions} ${week.sessions === 1 ? 'session' : 'sessions'}`}
        </Text>
      </Text>
      <View style={styles.days}>
        {DAY_LETTERS.map((letter, i) => {
          const active = week.perDay[i] > 0;
          const h = 6 + Math.round((week.perDay[i] / week.max) * 34);
          return (
            <View key={i} style={styles.dayCol}>
              <View style={styles.barTrack}>
                <View
                  style={{
                    height: active ? h : 4,
                    width: 8,
                    borderRadius: 4,
                    backgroundColor: active ? t.accent : t.border,
                  }}
                />
              </View>
              <Text style={[styles.dayLetter, { color: active ? t.text : t.textMuted }]}>
                {letter}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.md,
    borderWidth: 1,
    padding: spacing.md,
    gap: spacing.sm,
    ...shadow.card,
  },
  label: { fontFamily: mono, fontSize: 10, fontWeight: '700', letterSpacing: 1 },
  summary: { fontSize: 22, fontWeight: '800' },
  days: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 2 },
  dayCol: { alignItems: 'center', gap: 6, flex: 1 },
  barTrack: { height: 40, justifyContent: 'flex-end' },
  dayLetter: { fontSize: 11, fontWeight: '700' },
});
