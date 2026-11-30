import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/useTheme';
import { radius, shadow, spacing } from '@/theme';
import { useAuth } from '@/auth/AuthContext';
import { listActivities } from '@/db/database';
import {
  Challenge,
  ChallengeStanding,
  computeProgress,
  getChallenge,
  getChallengeStandings,
  joinChallenge,
  leaveChallenge,
  updateMyProgress,
} from '@/lib/challenges';
import { formatMetric, metricLabel } from '@/utils/format';

export default function ChallengeDetail() {
  const t = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [standings, setStandings] = useState<ChallengeStanding[]>([]);
  const [joined, setJoined] = useState(false);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    if (!user) return;
    const ch = await getChallenge(String(id));
    setChallenge(ch);
    if (ch) {
      // Keep my progress current from my local activities.
      const locals = await listActivities();
      const rows = await getChallengeStandings(String(id), user.id);
      const mine = rows.find((r) => r.isMe);
      setJoined(!!mine);
      if (mine) {
        await updateMyProgress(ch, locals, user.id).catch(() => {});
      }
      setStandings(await getChallengeStandings(String(id), user.id));
    }
  }, [id, user]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      refresh().catch(() => {});
      return () => {
        active = false;
      };
    }, [refresh])
  );

  const onToggleJoin = async () => {
    if (!user || !challenge) return;
    setBusy(true);
    try {
      if (joined) await leaveChallenge(challenge.id, user.id);
      else {
        const locals = await listActivities();
        await joinChallenge(challenge, locals, user.id);
      }
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  if (!challenge) return <View style={[styles.center, { backgroundColor: t.bg }]} />;

  const now = Date.now();
  const ended = now > challenge.endsAt;
  const myProgress = standings.find((s) => s.isMe)?.progress ?? 0;
  const pct = challenge.goal > 0 ? Math.min(1, myProgress / challenge.goal) : 0;

  return (
    <ScrollView style={{ backgroundColor: t.bg }} contentContainerStyle={{ paddingBottom: spacing.xl }}>
      <Stack.Screen options={{ title: 'Challenge' }} />

      <View style={styles.header}>
        <Text style={[styles.title, { color: t.text }]}>{challenge.name}</Text>
        <Text style={[styles.sub, { color: t.textMuted }]}>
          {metricLabel(challenge.metric)} · goal {formatMetric(challenge.goal, challenge.metric)}
          {challenge.sport !== 'all' ? ` · ${challenge.sport}` : ''}
        </Text>
        <Text style={[styles.sub, { color: t.textMuted }]}>
          {new Date(challenge.startsAt).toLocaleDateString([], { day: 'numeric', month: 'short' })} –{' '}
          {new Date(challenge.endsAt).toLocaleDateString([], { day: 'numeric', month: 'short' })}
          {ended ? ' · ended' : ''}
        </Text>
      </View>

      {joined ? (
        <View style={[styles.card, { backgroundColor: t.surface, borderColor: t.border }]}>
          <Text style={[styles.cardLabel, { color: t.textMuted }]}>YOUR PROGRESS</Text>
          <Text style={[styles.big, { color: t.text }]}>
            {formatMetric(myProgress, challenge.metric)}{' '}
            <Text style={{ color: t.textMuted, fontSize: 16 }}>/ {formatMetric(challenge.goal, challenge.metric)}</Text>
          </Text>
          <View style={[styles.track, { backgroundColor: t.surfaceAlt }]}>
            <View style={[styles.fill, { backgroundColor: pct >= 1 ? '#2FBF71' : t.accent, width: `${pct * 100}%` }]} />
          </View>
          {pct >= 1 ? (
            <Text style={{ color: '#2FBF71', fontWeight: '800', marginTop: 4 }}>Goal complete 🎉</Text>
          ) : null}
        </View>
      ) : null}

      <Pressable
        onPress={onToggleJoin}
        disabled={busy || ended}
        style={[
          styles.joinBtn,
          joined
            ? { backgroundColor: t.surfaceAlt, borderColor: t.border, borderWidth: 1 }
            : { backgroundColor: t.accent, opacity: ended ? 0.5 : 1 },
        ]}
      >
        {busy ? (
          <ActivityIndicator color={joined ? t.text : '#fff'} />
        ) : (
          <Text style={{ color: joined ? t.text : '#fff', fontWeight: '800', fontSize: 16 }}>
            {ended ? 'Challenge ended' : joined ? 'Leave challenge' : 'Join challenge'}
          </Text>
        )}
      </Pressable>

      <Text style={[styles.section, { color: t.textMuted }]}>STANDINGS</Text>
      <View style={[styles.board, { backgroundColor: t.surface, borderColor: t.border }]}>
        {standings.length === 0 ? (
          <Text style={[styles.emptyBoard, { color: t.textMuted }]}>
            No one has joined yet. Be the first!
          </Text>
        ) : (
          standings.map((s, i) => (
            <View
              key={s.userId}
              style={[
                styles.rowStanding,
                i > 0 && { borderTopColor: t.border, borderTopWidth: 1 },
                s.isMe && { backgroundColor: t.surfaceAlt },
              ]}
            >
              <Text style={[styles.rank, { color: t.textMuted }]}>{s.rank}</Text>
              <Text style={[styles.athlete, { color: t.text }]} numberOfLines={1}>
                {s.athleteName}{s.isMe ? '  (you)' : ''}
              </Text>
              <Text style={[styles.value, { color: s.rank === 1 ? t.accent : t.text }]}>
                {formatMetric(s.progress, challenge.metric)}
              </Text>
            </View>
          ))
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: { padding: spacing.md, paddingBottom: spacing.sm, gap: 2 },
  title: { fontSize: 24, fontWeight: '800' },
  sub: { fontSize: 14 },
  card: {
    margin: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    gap: spacing.sm,
    ...shadow.card,
  },
  cardLabel: { fontSize: 12, fontWeight: '700', letterSpacing: 0 },
  big: { fontSize: 34, fontWeight: '800' },
  track: { height: 12, borderRadius: 6, overflow: 'hidden', marginTop: 4 },
  fill: { height: 12, borderRadius: 6 },
  joinBtn: {
    marginHorizontal: spacing.md,
    height: 54,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  section: { fontSize: 12, fontWeight: '700', letterSpacing: 0, marginTop: spacing.lg, marginLeft: spacing.md + 4, marginBottom: spacing.sm },
  board: {
    marginHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    overflow: 'hidden',
    ...shadow.card,
  },
  emptyBoard: { padding: spacing.lg, fontSize: 14, textAlign: 'center' },
  rowStanding: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.md, paddingVertical: spacing.md },
  rank: { width: 24, fontSize: 16, fontWeight: '800', textAlign: 'center' },
  athlete: { flex: 1, fontSize: 16, fontWeight: '700' },
  value: { fontSize: 16, fontWeight: '800' },
});
