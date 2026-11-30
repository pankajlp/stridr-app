import React, { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SportBadge } from '@/components/SportBadge';
import { useTheme } from '@/useTheme';
import { mono, radius, shadow, spacing } from '@/theme';
import { useAuth } from '@/auth/AuthContext';
import { listSegments, SegmentSummary } from '@/lib/segments';
import { ChallengeSummary, listChallenges } from '@/lib/challenges';
import { ClubSummary, listClubs } from '@/lib/clubs';
import { formatDistance, formatDuration, formatMetric } from '@/utils/format';

type Tab = 'segments' | 'challenges' | 'clubs';
const TABS: { key: Tab; label: string }[] = [
  { key: 'segments', label: 'Segments' },
  { key: 'challenges', label: 'Challenges' },
  { key: 'clubs', label: 'Clubs' },
];

export default function ExploreScreen() {
  const t = useTheme();
  const router = useRouter();
  const { status, user } = useAuth();
  const [tab, setTab] = useState<Tab>('segments');
  const [segments, setSegments] = useState<SegmentSummary[]>([]);
  const [challenges, setChallenges] = useState<ChallengeSummary[]>([]);
  const [clubs, setClubs] = useState<ClubSummary[]>([]);
  const [loaded, setLoaded] = useState(false);

  const signedIn = status === 'signedIn' && !!user;

  const load = useCallback(async () => {
    if (!signedIn || !user) {
      setLoaded(true);
      return;
    }
    try {
      if (tab === 'segments') setSegments(await listSegments(user.id));
      else if (tab === 'challenges') setChallenges(await listChallenges(user.id));
      else setClubs(await listClubs(user.id));
    } catch {
      // schema not applied yet → empty
    }
    setLoaded(true);
  }, [signedIn, user, tab]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      setLoaded(false);
      load().finally(() => active && setLoaded(true));
      return () => {
        active = false;
      };
    }, [load])
  );

  const canCreate = tab === 'challenges' || tab === 'clubs';

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      {/* Segmented control */}
      <View style={[styles.segmented, { backgroundColor: t.surfaceAlt, borderColor: t.border }]}>
        {TABS.map((x) => {
          const active = x.key === tab;
          return (
            <Pressable
              key={x.key}
              onPress={() => setTab(x.key)}
              style={[styles.segItem, active && { backgroundColor: t.accent }]}
            >
              <Text style={{ color: active ? t.accentText : t.textMuted, fontWeight: '800', fontSize: 14 }}>
                {x.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {!signedIn ? (
        <Empty icon="lock-closed-outline" title="Sign in to explore"
          body="Segments, challenges and clubs need an account. Sign in from the You tab." />
      ) : tab === 'segments' ? (
        <SegmentList data={segments} loaded={loaded}
          onOpen={(id) => router.push(`/segment/${id}`)} />
      ) : tab === 'challenges' ? (
        <ChallengeList data={challenges} loaded={loaded}
          onOpen={(id) => router.push(`/challenge/${id}`)} />
      ) : (
        <ClubList data={clubs} loaded={loaded}
          onOpen={(id) => router.push(`/club/${id}`)} />
      )}

      {signedIn && canCreate ? (
        <Pressable
          onPress={() => router.push(tab === 'challenges' ? '/challenge/create' : '/club/create')}
          style={[styles.fab, { backgroundColor: t.accent }]}
        >
          <Ionicons name="add" size={30} color="#fff" />
        </Pressable>
      ) : null}
    </View>
  );
}

// ---- lists ----

function SegmentList({ data, loaded, onOpen }: { data: SegmentSummary[]; loaded: boolean; onOpen: (id: string) => void }) {
  const t = useTheme();
  if (loaded && data.length === 0)
    return <Empty icon="trophy-outline" title="No segments yet"
      body={'Open one of your activities and tap "Segment" to start a leaderboard.'} />;
  return (
    <FlatList
      contentContainerStyle={styles.list}
      data={data}
      keyExtractor={(s) => s.id}
      renderItem={({ item }) => (
        <Pressable onPress={() => onOpen(item.id)} style={[styles.row, { backgroundColor: t.surface, borderColor: t.border }]}>
          <SportBadge sport={item.sport} size={44} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.name, { color: t.text }]} numberOfLines={1}>{item.name}</Text>
            <Text style={[styles.meta, { color: t.textMuted }]}>
              {formatDistance(item.distanceMeters)} · {item.effortCount} {item.effortCount === 1 ? 'athlete' : 'athletes'}
            </Text>
          </View>
          {item.myBestSeconds != null ? (
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={[styles.prValue, { color: t.accent }]}>{formatDuration(item.myBestSeconds)}</Text>
              <Text style={[styles.prLabel, { color: t.textMuted }]}>your PR</Text>
            </View>
          ) : null}
          <Ionicons name="chevron-forward" size={18} color={t.textMuted} />
        </Pressable>
      )}
    />
  );
}

function ChallengeList({ data, loaded, onOpen }: { data: ChallengeSummary[]; loaded: boolean; onOpen: (id: string) => void }) {
  const t = useTheme();
  const now = Date.now();
  if (loaded && data.length === 0)
    return <Empty icon="flag-outline" title="No challenges yet"
      body={'Tap + to create a challenge, a shared goal like "Run 50 km this month."'} />;
  return (
    <FlatList
      contentContainerStyle={styles.list}
      data={data}
      keyExtractor={(c) => c.id}
      renderItem={({ item }) => {
        const ended = now > item.endsAt;
        const pct = item.goal > 0 ? Math.min(1, item.myProgress / item.goal) : 0;
        return (
          <Pressable onPress={() => onOpen(item.id)} style={[styles.card, { backgroundColor: t.surface, borderColor: t.border }]}>
            <View style={styles.cardHead}>
              <Text style={[styles.name, { color: t.text }]} numberOfLines={1}>{item.name}</Text>
              {item.joined ? <Ionicons name="checkmark-circle" size={20} color={t.accent} /> : null}
            </View>
            <Text style={[styles.meta, { color: t.textMuted }]}>
              Goal {formatMetric(item.goal, item.metric)}
              {item.sport !== 'all' ? ` · ${item.sport}` : ''} · {item.participantCount} in ·{' '}
              {ended ? 'ended' : `ends ${new Date(item.endsAt).toLocaleDateString([], { day: 'numeric', month: 'short' })}`}
            </Text>
            {item.joined ? (
              <View style={styles.progressWrap}>
                <View style={[styles.progressTrack, { backgroundColor: t.surfaceAlt }]}>
                  <View style={[styles.progressFill, { backgroundColor: t.accent, width: `${pct * 100}%` }]} />
                </View>
                <Text style={[styles.progressText, { color: t.textMuted }]}>
                  {formatMetric(item.myProgress, item.metric)} of {formatMetric(item.goal, item.metric)}
                </Text>
              </View>
            ) : null}
          </Pressable>
        );
      }}
    />
  );
}

function ClubList({ data, loaded, onOpen }: { data: ClubSummary[]; loaded: boolean; onOpen: (id: string) => void }) {
  const t = useTheme();
  if (loaded && data.length === 0)
    return <Empty icon="people-outline" title="No clubs yet"
      body="Tap + to start a club and bring your crew together." />;
  return (
    <FlatList
      contentContainerStyle={styles.list}
      data={data}
      keyExtractor={(c) => c.id}
      renderItem={({ item }) => (
        <Pressable onPress={() => onOpen(item.id)} style={[styles.row, { backgroundColor: t.surface, borderColor: t.border }]}>
          <View style={[styles.clubIcon, { backgroundColor: t.accent }]}>
            <Ionicons name="people" size={22} color="#fff" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.name, { color: t.text }]} numberOfLines={1}>{item.name}</Text>
            <Text style={[styles.meta, { color: t.textMuted }]} numberOfLines={1}>
              {item.memberCount} {item.memberCount === 1 ? 'member' : 'members'}
              {item.description ? ` · ${item.description}` : ''}
            </Text>
          </View>
          {item.joined ? <Ionicons name="checkmark-circle" size={20} color={t.accent} /> : null}
          <Ionicons name="chevron-forward" size={18} color={t.textMuted} />
        </Pressable>
      )}
    />
  );
}

function Empty({ icon, title, body }: { icon: keyof typeof Ionicons.glyphMap; title: string; body: string }) {
  const t = useTheme();
  return (
    <View style={styles.empty}>
      <Ionicons name={icon} size={64} color={t.textMuted} style={{ marginBottom: spacing.md }} />
      <Text style={[styles.emptyTitle, { color: t.text }]}>{title}</Text>
      <Text style={[styles.emptyBody, { color: t.textMuted }]}>{body}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  segmented: {
    flexDirection: 'row',
    margin: spacing.md,
    marginBottom: spacing.sm,
    padding: 4,
    borderRadius: radius.md,
    gap: 4,
    borderWidth: 1,
  },
  segItem: { flex: 1, alignItems: 'center', paddingVertical: spacing.sm, borderRadius: radius.sm },
  list: { padding: spacing.md, paddingTop: spacing.sm, gap: spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    ...shadow.card,
  },
  card: {
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    gap: 6,
    ...shadow.card,
  },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  name: { fontSize: 16, fontWeight: '800' },
  meta: { fontSize: 13, marginTop: 2 },
  prValue: { fontSize: 16, fontWeight: '800' },
  prLabel: { fontFamily: mono, fontSize: 9, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  clubIcon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  progressWrap: { marginTop: spacing.sm, gap: 4 },
  progressTrack: { height: 8, borderRadius: 4, overflow: 'hidden' },
  progressFill: { height: 8, borderRadius: 4 },
  progressText: { fontSize: 12, fontWeight: '600' },
  fab: {
    position: 'absolute',
    right: spacing.lg,
    bottom: spacing.lg,
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow.floating,
  },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  emptyTitle: { fontSize: 20, fontWeight: '800' },
  emptyBody: { fontSize: 15, textAlign: 'center', marginTop: spacing.sm, lineHeight: 21 },
});
