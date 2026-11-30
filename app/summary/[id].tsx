import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { RouteMap } from '@/components/RouteMap';
import { useTheme } from '@/useTheme';
import { mono, radius, shadow, spacing } from '@/theme';
import { Activity, SPORTS } from '@/types';
import { getActivity, listActivities } from '@/db/database';
import { computeRecords } from '@/utils/records';
import {
  formatDistance,
  formatDuration,
  formatElevation,
  formatKm,
  formatPace,
  formatWhen,
} from '@/utils/format';

export default function SummaryScreen() {
  const t = useTheme();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [activity, setActivity] = useState<Activity | null>(null);
  const [all, setAll] = useState<Activity[]>([]);

  useEffect(() => {
    getActivity(String(id)).then(setActivity).catch(() => {});
    listActivities().then(setAll).catch(() => {});
  }, [id]);

  // Records this activity set (its startedAt matches a computed record's `when`).
  const prBadges = useMemo(() => {
    if (!activity) return [];
    return computeRecords(all)
      .filter((r) => r.when === activity.startedAt)
      .map((r) => r.label);
  }, [activity, all]);

  if (!activity) {
    return <View style={[styles.fill, { backgroundColor: t.bg }]} />;
  }

  const sport = SPORTS.find((s) => s.type === activity.sport);
  const isRide = activity.sport === 'ride';
  const pace = activity.distanceMeters > 0
    ? activity.movingSeconds / (activity.distanceMeters / 1000)
    : 0;
  const speedKmh = ((activity.distanceMeters / 1000) / (activity.movingSeconds / 3600)) || 0;

  const done = () => router.replace('/(tabs)/history');
  const viewActivity = () => router.replace(`/activity/${activity.id}`);

  return (
    <SafeAreaView style={[styles.fill, { backgroundColor: t.bg }]} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={{ padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xl }}>
        <View style={styles.header}>
          <Text style={[styles.kicker, { color: t.accent }]}>ACTIVITY SAVED</Text>
          <Text style={[styles.title, { color: t.text }]}>Nice work</Text>
          <Text style={[styles.sub, { color: t.textMuted }]}>
            {sport?.label ?? 'Activity'} · {formatWhen(activity.startedAt)}
          </Text>
        </View>

        <View style={[styles.mapWrap, { backgroundColor: t.surfaceAlt, borderColor: t.border }]}>
          <RouteMap path={activity.path} fit endpoints style={styles.fill} />
        </View>

        {prBadges.length > 0 ? (
          <View style={styles.badgeRow}>
            {prBadges.map((label) => (
              <View key={label} style={[styles.badge, { backgroundColor: t.accent }]}>
                <Ionicons name="trophy" size={14} color={t.accentText} />
                <Text style={[styles.badgeText, { color: t.accentText }]}>New {label.toLowerCase()}</Text>
              </View>
            ))}
          </View>
        ) : null}

        <View style={[styles.heroCard, { backgroundColor: t.surface, borderColor: t.border }]}>
          <Text style={[styles.heroLabel, { color: t.textMuted }]}>DISTANCE</Text>
          <Text style={[styles.heroValue, { color: t.text }]}>
            {formatKm(activity.distanceMeters)}
            <Text style={[styles.heroUnit, { color: t.textMuted }]}> km</Text>
          </Text>
          <View style={[styles.metricRow, { borderTopColor: t.border }]}>
            <Metric label="Time" value={formatDuration(activity.movingSeconds)} />
            <Metric label={isRide ? 'Speed' : 'Pace'} value={isRide ? `${speedKmh.toFixed(1)} km/h` : `${formatPace(pace)} /km`} />
            <Metric label="Elev" value={`${formatElevation(activity.elevationGain)} m`} />
          </View>
        </View>

        <Pressable onPress={viewActivity} style={[styles.btn, { backgroundColor: t.accent }]}>
          <Text style={[styles.btnText, { color: t.accentText }]}>View activity</Text>
        </Pressable>
        <Pressable onPress={done} style={[styles.btnGhost, { borderColor: t.border }]}>
          <Text style={[styles.btnGhostText, { color: t.text }]}>Done</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  const t = useTheme();
  return (
    <View>
      <Text style={[styles.metricLabel, { color: t.textMuted }]}>{label.toUpperCase()}</Text>
      <Text style={[styles.metricValue, { color: t.text }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  header: { alignItems: 'center', paddingTop: spacing.sm, gap: 2 },
  kicker: { fontFamily: mono, fontSize: 10, fontWeight: '700', letterSpacing: 1 },
  title: { fontSize: 30, fontWeight: '900' },
  sub: { fontSize: 14 },
  mapWrap: {
    height: 260,
    borderRadius: radius.md,
    borderWidth: 1,
    overflow: 'hidden',
  },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    height: 34,
    borderRadius: radius.pill,
  },
  badgeText: { fontSize: 13, fontWeight: '800' },
  heroCard: {
    borderRadius: radius.md,
    borderWidth: 1,
    padding: spacing.lg,
    ...shadow.card,
  },
  heroLabel: { fontFamily: mono, fontSize: 10, fontWeight: '700', letterSpacing: 1 },
  heroValue: { fontSize: 52, fontWeight: '900', marginTop: 2 },
  heroUnit: { fontSize: 22, fontWeight: '700' },
  metricRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    marginTop: spacing.md,
    paddingTop: spacing.md,
  },
  metricLabel: { fontFamily: mono, fontSize: 9, fontWeight: '700', letterSpacing: 0.5 },
  metricValue: { fontSize: 18, fontWeight: '800', marginTop: 3 },
  btn: { height: 54, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  btnText: { fontSize: 16, fontWeight: '800' },
  btnGhost: { height: 54, borderRadius: radius.md, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  btnGhostText: { fontSize: 16, fontWeight: '700' },
});
