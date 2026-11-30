import React, { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { RouteMap } from '@/components/RouteMap';
import { useTheme } from '@/useTheme';
import { radius, shadow, spacing } from '@/theme';
import { useAuth } from '@/auth/AuthContext';
import {
  getLeaderboard,
  getSegment,
  LeaderboardRow,
  Segment,
} from '@/lib/segments';
import { formatDistance, formatDuration } from '@/utils/format';

const MEDALS = ['🥇', '🥈', '🥉'];

export default function SegmentLeaderboard() {
  const t = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const [segment, setSegment] = useState<Segment | null>(null);
  const [rows, setRows] = useState<LeaderboardRow[]>([]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      const uid = user?.id ?? '';
      getSegment(String(id)).then((s) => active && setSegment(s));
      getLeaderboard(String(id), uid).then((r) => active && setRows(r));
      return () => {
        active = false;
      };
    }, [id, user])
  );

  return (
    <ScrollView style={{ backgroundColor: t.bg }} contentContainerStyle={{ paddingBottom: spacing.xl }}>
      <Stack.Screen options={{ title: 'Leaderboard' }} />

      <View style={styles.header}>
        <Text style={[styles.title, { color: t.text }]}>{segment?.name ?? 'Segment'}</Text>
        {segment ? (
          <Text style={[styles.sub, { color: t.textMuted }]}>
            {formatDistance(segment.distanceMeters)} · {rows.length}{' '}
            {rows.length === 1 ? 'athlete' : 'athletes'}
          </Text>
        ) : null}
      </View>

      {segment && segment.path.length > 1 ? (
        <View style={styles.mapWrap}>
          <RouteMap path={segment.path} fit endpoints style={{ flex: 1 }} />
        </View>
      ) : null}

      <Text style={[styles.section, { color: t.textMuted }]}>LEADERBOARD</Text>
      <View style={[styles.board, { backgroundColor: t.surface, borderColor: t.border }]}>
        {rows.length === 0 ? (
          <Text style={[styles.emptyBoard, { color: t.textMuted }]}>
            No efforts yet. Record an activity through this segment to set the pace.
          </Text>
        ) : (
          rows.map((r, i) => (
            <View
              key={r.userId}
              style={[
                styles.effort,
                i > 0 && { borderTopColor: t.border, borderTopWidth: 1 },
                r.isMe && { backgroundColor: t.surfaceAlt },
              ]}
            >
              <Text style={[styles.rank, { color: t.textMuted }]}>
                {r.rank <= 3 ? MEDALS[r.rank - 1] : r.rank}
              </Text>
              <Text style={[styles.athlete, { color: t.text }]} numberOfLines={1}>
                {r.athleteName}
                {r.isMe ? '  (you)' : ''}
              </Text>
              <Text style={[styles.time, { color: r.rank === 1 ? t.accent : t.text }]}>
                {formatDuration(r.seconds)}
              </Text>
            </View>
          ))
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  header: { padding: spacing.md, paddingBottom: spacing.sm },
  title: { fontSize: 24, fontWeight: '800' },
  sub: { fontSize: 14, marginTop: 2 },
  mapWrap: {
    height: 200,
    marginHorizontal: spacing.md,
    borderRadius: radius.lg,
    overflow: 'hidden',
  },
  section: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0,
    marginTop: spacing.lg,
    marginLeft: spacing.md + 4,
    marginBottom: spacing.sm,
  },
  board: {
    marginHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    overflow: 'hidden',
    ...shadow.card,
  },
  emptyBoard: { padding: spacing.lg, fontSize: 14, textAlign: 'center', lineHeight: 20 },
  effort: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  rank: { width: 28, fontSize: 16, fontWeight: '800', textAlign: 'center' },
  athlete: { flex: 1, fontSize: 16, fontWeight: '700' },
  time: { fontSize: 17, fontWeight: '800', fontVariant: ['tabular-nums'] },
});
