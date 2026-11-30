import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/useTheme';
import { mono, radius, shadow, spacing } from '@/theme';

type ActivityLike = { startedAt: number; distanceMeters: number };

const WEEKS = 12;
const MS_WEEK = 7 * 86400000;

/** Midnight Monday of the week containing `ts`. */
function startOfWeek(ts: number): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.getTime();
}

/**
 * A 12-week distance bar chart + weekly average, so even a few activities
 * read as a training trend. Bars use the accent (recent effort = the live
 * thing); empty weeks are faint.
 */
export function TrainingChart({ activities }: { activities: ActivityLike[] }) {
  const t = useTheme();

  const { weeks, avgKm } = useMemo(() => {
    const thisWeek = startOfWeek(Date.now());
    const oldest = thisWeek - (WEEKS - 1) * MS_WEEK;
    const buckets = new Array(WEEKS).fill(0);
    for (const a of activities) {
      if (a.startedAt < oldest) continue;
      const idx = Math.floor((startOfWeek(a.startedAt) - oldest) / MS_WEEK);
      if (idx >= 0 && idx < WEEKS) buckets[idx] += a.distanceMeters;
    }
    const total = buckets.reduce((s, m) => s + m, 0);
    return { weeks: buckets, avgKm: total / 1000 / WEEKS };
  }, [activities]);

  const max = Math.max(...weeks, 1);

  return (
    <View style={[styles.card, { backgroundColor: t.surface, borderColor: t.border }]}>
      <View style={styles.head}>
        <Text style={[styles.label, { color: t.textMuted }]}>LAST 12 WEEKS</Text>
        <Text style={[styles.avg, { color: t.textMuted }]}>
          avg <Text style={{ color: t.text, fontWeight: '800' }}>{avgKm.toFixed(1)} km</Text>/wk
        </Text>
      </View>
      <View style={styles.bars}>
        {weeks.map((m, i) => {
          const active = m > 0;
          const h = 8 + Math.round((m / max) * 56);
          return (
            <View
              key={i}
              style={{
                flex: 1,
                height: active ? h : 6,
                borderRadius: 3,
                backgroundColor: active ? t.accent : t.border,
              }}
            />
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
    gap: spacing.md,
    ...shadow.card,
  },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  label: { fontFamily: mono, fontSize: 10, fontWeight: '700', letterSpacing: 1 },
  avg: { fontSize: 13, fontWeight: '600' },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 5, height: 64 },
});
