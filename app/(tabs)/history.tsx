import React, { useCallback, useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { MiniRoute } from '@/components/MiniRoute';
import { KudosButton } from '@/components/KudosButton';
import { SportBadge } from '@/components/SportBadge';
import { WeekStrip } from '@/components/WeekStrip';
import { useTheme } from '@/useTheme';
import { mono, radius, shadow, spacing } from '@/theme';
import { Activity, SPORTS } from '@/types';
import { listActivities } from '@/db/database';
import { useAuth } from '@/auth/AuthContext';
import { FeedActivity, getFeed, setKudos } from '@/lib/social';
import { blockUser } from '@/lib/safety';
import { confirmBlock, contentActionMenu } from '@/utils/moderation';
import { useReportSheet } from '@/components/ReportSheet';
import { shareActivity } from '@/utils/share';
import {
  formatDistance,
  formatDuration,
  formatElevation,
  formatPace,
  formatWhen,
} from '@/utils/format';

/** Local activities are shown for guests; the cloud feed adds athlete + kudos. */
type Item = FeedActivity | (Activity & { athleteName?: undefined });

export default function HistoryScreen() {
  const t = useTheme();
  const router = useRouter();
  const { status, user } = useAuth();
  const [items, setItems] = useState<Item[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const signedIn = status === 'signedIn' && !!user;
  const { openReport, reportSheet } = useReportSheet(user?.id);

  const load = useCallback(async () => {
    if (signedIn && user) {
      const feed = await getFeed(user.id);
      setItems(feed);
    } else {
      const local = await listActivities();
      setItems(local);
    }
    setLoaded(true);
  }, [signedIn, user]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      load().catch(() => active && setLoaded(true));
      return () => {
        active = false;
      };
    }, [load])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await load().catch(() => {});
    setRefreshing(false);
  };

  const onBlockAthlete = async (feed: FeedActivity) => {
    if (!user) return;
    // Drop everything from this athlete out of the feed immediately.
    setItems((prev) =>
      prev.filter((x) => !('athleteId' in x) || x.athleteId !== feed.athleteId)
    );
    try {
      await blockUser(user.id, feed.athleteId);
    } catch {
      load(); // reconcile on failure
    }
  };

  const onModerate = (feed: FeedActivity) => {
    contentActionMenu({
      name: feed.athleteName,
      onReport: () =>
        openReport({
          type: 'activity',
          id: feed.id,
          userId: feed.athleteId,
          label: 'this activity',
        }),
      onBlock: () => confirmBlock(feed.athleteName, () => onBlockAthlete(feed)),
    });
  };

  const onToggleKudos = async (item: FeedActivity) => {
    if (!user) return;
    const next = !item.kudoedByMe;
    setItems((prev) =>
      prev.map((x) =>
        x.id === item.id && 'kudosCount' in x
          ? { ...x, kudoedByMe: next, kudosCount: x.kudosCount + (next ? 1 : -1) }
          : x
      )
    );
    try {
      await setKudos(item.id, user.id, next);
    } catch {
      load(); // reconcile on failure
    }
  };

  // "THIS WEEK" summary is built from the current user's own activities.
  const mine = signedIn
    ? items.filter((i): i is FeedActivity => 'isMine' in i && !!i.isMine)
    : (items as Activity[]);
  const header = mine.length > 0 ? <WeekStrip activities={mine} /> : null;

  if (loaded && items.length === 0) {
    return (
      <View style={{ flex: 1, backgroundColor: t.bg }}>
        {header}
        <View style={styles.empty}>
          <Ionicons
            name={signedIn ? 'people-circle-outline' : 'flag-outline'}
            size={72}
            color={t.textMuted}
            style={{ marginBottom: spacing.sm }}
          />
          <Text style={[styles.emptyTitle, { color: t.text }]}>
            {signedIn ? 'Your feed is quiet' : 'No activities yet'}
          </Text>
          <Text style={[styles.emptyBody, { color: t.textMuted }]}>
            {signedIn
              ? 'Record an activity, or follow other athletes to see theirs here.'
              : 'Head to the Record tab and start your first run or ride.'}
          </Text>
        </View>
      </View>
    );
  }

  const list = (
    <FlatList
      style={{ backgroundColor: t.bg }}
      contentContainerStyle={{ padding: spacing.md, gap: spacing.md }}
      data={items}
      keyExtractor={(a) => a.id}
      ListHeaderComponent={header}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={t.accent} />
      }
      renderItem={({ item }) => {
        const isFeed = 'athleteName' in item && item.athleteName !== undefined;
        const feed = isFeed ? (item as FeedActivity) : null;
        return (
          <ActivityCard
            activity={item}
            feed={feed}
            onPress={() => router.push(`/activity/${item.id}`)}
            onToggleKudos={feed ? () => onToggleKudos(feed) : undefined}
            onModerate={feed && !feed.isMine ? () => onModerate(feed) : undefined}
          />
        );
      }}
    />
  );

  return (
    <View style={{ flex: 1 }}>
      {list}
      {reportSheet}
    </View>
  );
}

function ActivityCard({
  activity,
  feed,
  onPress,
  onToggleKudos,
  onModerate,
}: {
  activity: Item;
  feed: FeedActivity | null;
  onPress?: () => void;
  onToggleKudos?: () => void;
  onModerate?: () => void;
}) {
  const t = useTheme();
  const { width } = useWindowDimensions();
  const sport = SPORTS.find((s) => s.type === activity.sport);
  const cardWidth = width - spacing.md * 2;
  const pace = activity.distanceMeters > 0
    ? activity.movingSeconds / (activity.distanceMeters / 1000)
    : 0;

  const isRide = activity.sport === 'ride';
  const speedKmh = ((activity.distanceMeters / 1000) / (activity.movingSeconds / 3600)) || 0;

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={[styles.card, { backgroundColor: t.surface, borderColor: t.border }]}
    >
      <View style={styles.cardHead}>
        {feed ? (
          <View style={[styles.avatar, { backgroundColor: t.accent }]}>
            <Text style={styles.avatarText}>{feed.athleteName[0]?.toUpperCase() ?? 'A'}</Text>
          </View>
        ) : (
          <SportBadge sport={activity.sport} size={42} />
        )}
        <View style={{ flex: 1 }}>
          <Text style={[styles.cardTitle, { color: t.text }]} numberOfLines={1}>
            {feed ? feed.athleteName : activity.title}
          </Text>
          <Text style={[styles.cardWhen, { color: t.textMuted }]}>
            {feed ? `${sport?.icon ?? ''} ${feed.title} · ` : ''}
            {formatWhen(activity.startedAt)}
          </Text>
        </View>
        {onModerate ? (
          <Pressable onPress={onModerate} hitSlop={10} style={styles.moreBtn}>
            <Ionicons name="ellipsis-horizontal" size={20} color={t.textMuted} />
          </Pressable>
        ) : null}
      </View>

      <View style={[styles.thumb, { backgroundColor: t.surfaceAlt }]}>
        <MiniRoute path={activity.path} width={cardWidth - 2} height={150} />
        {activity.photos && activity.photos.length > 0 ? (
          <View style={styles.photoBadge}>
            <Ionicons name="camera" size={13} color="#fff" />
            <Text style={styles.photoBadgeText}>{activity.photos.length}</Text>
          </View>
        ) : null}
      </View>

      <View style={styles.cardStats}>
        <CardStat label="Distance" value={formatDistance(activity.distanceMeters)} />
        <CardStat label="Time" value={formatDuration(activity.movingSeconds)} />
        <CardStat
          label={isRide ? 'Speed' : 'Pace'}
          value={isRide ? `${speedKmh.toFixed(1)} km/h` : `${formatPace(pace)} /km`}
        />
        <CardStat label="Elev" value={`${formatElevation(activity.elevationGain)} m`} />
      </View>

      {feed && onToggleKudos ? (
        <View style={[styles.kudosRow, { borderTopColor: t.border }]}>
          <KudosButton count={feed.kudosCount} active={feed.kudoedByMe} onToggle={onToggleKudos} />
          <Pressable
            onPress={onPress}
            disabled={!onPress}
            style={[styles.actionPill, { backgroundColor: t.surfaceAlt, borderColor: t.border }]}
          >
            <Ionicons name="chatbubble-outline" size={16} color={t.textMuted} />
            <Text style={[styles.actionPillText, { color: t.textMuted }]}>{feed.commentCount}</Text>
          </Pressable>
          <Pressable
            onPress={() => shareActivity(feed, feed.athleteName)}
            style={[styles.actionPill, { backgroundColor: t.surfaceAlt, borderColor: t.border }]}
          >
            <Ionicons name="share-social-outline" size={16} color={t.textMuted} />
          </Pressable>
        </View>
      ) : null}
    </Pressable>
  );
}

function CardStat({ label, value }: { label: string; value: string }) {
  const t = useTheme();
  return (
    <View>
      <Text style={[styles.cardStatLabel, { color: t.textMuted }]}>{label}</Text>
      <Text style={[styles.cardStatValue, { color: t.text }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  findBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    ...shadow.card,
  },
  findText: { flex: 1, fontSize: 15, fontWeight: '700' },
  card: {
    borderRadius: radius.md,
    borderWidth: 1,
    padding: spacing.md,
    gap: spacing.md,
    ...shadow.card,
  },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  moreBtn: { padding: spacing.xs },
  cardEmoji: { fontSize: 28 },
  avatar: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#fff', fontSize: 17, fontWeight: '800' },
  cardTitle: { fontSize: 16, fontWeight: '800' },
  cardWhen: { fontSize: 13, marginTop: 1 },
  thumb: { borderRadius: radius.sm, overflow: 'hidden', alignItems: 'center' },
  photoBadge: {
    position: 'absolute',
    top: spacing.sm,
    right: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#000A',
  },
  photoBadgeText: { color: '#fff', fontSize: 12, fontWeight: '800' },
  cardStats: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 2 },
  cardStatLabel: {
    fontFamily: mono,
    fontSize: 9,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  cardStatValue: { fontSize: 18, fontWeight: '800', marginTop: 3 },
  kudosRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderTopWidth: 1,
    paddingTop: spacing.sm,
    marginTop: 2,
  },
  actionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    height: 38,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  actionPillText: { fontSize: 15, fontWeight: '700' },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  emptyEmoji: { fontSize: 56, marginBottom: spacing.md },
  emptyTitle: { fontSize: 20, fontWeight: '800' },
  emptyBody: { fontSize: 15, textAlign: 'center', marginTop: spacing.sm, lineHeight: 21 },
});
