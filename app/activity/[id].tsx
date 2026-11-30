import React, { useCallback, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { RouteMap } from '@/components/RouteMap';
import { PhotoGallery } from '@/components/PhotoGallery';
import { Stat } from '@/components/Stat';
import { KudosButton } from '@/components/KudosButton';
import { SportBadge } from '@/components/SportBadge';
import { useTheme } from '@/useTheme';
import { radius, shadow, spacing } from '@/theme';
import { Activity, SPORTS } from '@/types';
import { deleteActivity, getActivity } from '@/db/database';
import { useAuth } from '@/auth/AuthContext';
import {
  addComment,
  Comment,
  deleteComment,
  FeedActivity,
  getComments,
  getKudos,
  getRemoteActivity,
  setKudos,
} from '@/lib/social';
import { blockUser } from '@/lib/safety';
import { confirmBlock, contentActionMenu } from '@/utils/moderation';
import { useReportSheet } from '@/components/ReportSheet';
import { shareActivity } from '@/utils/share';
import {
  formatDistance,
  formatDuration,
  formatElevation,
  formatKm,
  formatPace,
  formatSpeed,
  formatWhen,
} from '@/utils/format';

export default function ActivityDetail() {
  const t = useTheme();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const auth = useAuth();
  const { user } = auth;
  const [activity, setActivity] = useState<Activity | null>(null);
  const [remote, setRemote] = useState<FeedActivity | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [kudos, setKudosState] = useState({ count: 0, mine: false });
  const [comments, setComments] = useState<Comment[]>([]);
  const [commentText, setCommentText] = useState('');
  const [posting, setPosting] = useState(false);
  const { openReport, reportSheet } = useReportSheet(user?.id);

  const loadComments = useCallback(() => {
    if (user) getComments(String(id), user.id).then(setComments).catch(() => {});
  }, [id, user]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      getActivity(String(id)).then(async (a) => {
        if (!active) return;
        if (a) {
          setActivity(a);
          setRemote(null);
        } else if (user) {
          const r = await getRemoteActivity(String(id), user.id).catch(() => null);
          if (!active) return;
          if (r) {
            setActivity(r);
            setRemote(r);
            setKudosState({ count: r.kudosCount, mine: r.kudoedByMe });
          } else {
            setNotFound(true);
          }
        } else {
          setNotFound(true);
        }
      });
      if (user) {
        getKudos(String(id), user.id).then((k) => active && setKudosState(k)).catch(() => {});
        loadComments();
      }
      return () => {
        active = false;
      };
    }, [id, user, loadComments])
  );

  const onToggleKudos = async () => {
    if (!user) return;
    const next = !kudos.mine;
    setKudosState((k) => ({ count: k.count + (next ? 1 : -1), mine: next }));
    try {
      await setKudos(String(id), user.id, next);
    } catch {
      getKudos(String(id), user.id).then(setKudosState);
    }
  };

  const onPostComment = async () => {
    if (!user || !commentText.trim()) return;
    setPosting(true);
    try {
      await addComment(String(id), user.id, commentText);
      setCommentText('');
      loadComments();
    } finally {
      setPosting(false);
    }
  };

  const onDeleteComment = (cid: string) => {
    setComments((prev) => prev.filter((c) => c.id !== cid));
    deleteComment(cid).catch(loadComments);
  };

  const onModerateComment = (c: Comment) => {
    if (!user) return;
    contentActionMenu({
      name: c.authorName,
      onReport: () =>
        openReport({ type: 'comment', id: c.id, userId: c.userId, label: 'this comment' }),
      onBlock: () =>
        confirmBlock(c.authorName, async () => {
          setComments((prev) => prev.filter((x) => x.userId !== c.userId));
          try {
            await blockUser(user.id, c.userId);
          } catch {
            loadComments();
          }
        }),
    });
  };

  const onModerateAuthor = () => {
    if (!user || !remote) return;
    contentActionMenu({
      name: remote.athleteName,
      onReport: () =>
        openReport({
          type: 'activity',
          id: remote.id,
          userId: remote.athleteId,
          label: 'this activity',
        }),
      onBlock: () =>
        confirmBlock(remote.athleteName, async () => {
          try {
            await blockUser(user.id, remote.athleteId);
          } finally {
            router.back(); // their content is no longer visible to you
          }
        }),
    });
  };

  const onDelete = () => {
    Alert.alert('Delete activity?', 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteActivity(String(id));
          router.back();
        },
      },
    ]);
  };

  if (notFound) {
    return (
      <View style={[styles.center, { backgroundColor: t.bg }]}>
        <Text style={{ color: t.textMuted }}>Activity not found.</Text>
      </View>
    );
  }
  if (!activity) return <View style={[styles.center, { backgroundColor: t.bg }]} />;

  const sport = SPORTS.find((s) => s.type === activity.sport);
  const canManage = !remote;
  const pace = activity.distanceMeters > 0
    ? activity.movingSeconds / (activity.distanceMeters / 1000)
    : 0;
  const avgSpeedMps = activity.movingSeconds > 0
    ? activity.distanceMeters / activity.movingSeconds
    : 0;
  const isRide = activity.sport === 'ride';

  return (
    <ScrollView style={{ backgroundColor: t.bg }} contentContainerStyle={{ paddingBottom: spacing.xl }}>
      <Stack.Screen
        options={{
          title: sport?.label ?? 'Activity',
          headerRight: canManage
            ? () => (
                <Pressable onPress={onDelete} hitSlop={12}>
                  <Ionicons name="trash-outline" size={22} color="#E5484D" />
                </Pressable>
              )
            : remote && !remote.isMine
              ? () => (
                  <Pressable onPress={onModerateAuthor} hitSlop={12}>
                    <Ionicons name="ellipsis-horizontal" size={22} color={t.text} />
                  </Pressable>
                )
              : undefined,
        }}
      />

      <View style={styles.header}>
        <View style={styles.headerRow}>
          <SportBadge sport={activity.sport} size={46} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.title, { color: t.text }]}>{activity.title}</Text>
            <Text style={[styles.when, { color: t.textMuted }]}>
              {remote ? `${remote.athleteName} · ` : ''}{sport?.label} · {formatWhen(activity.startedAt)}
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.mapWrap}>
        <RouteMap path={activity.path} fit endpoints style={styles.map} />
      </View>

      {activity.photos && activity.photos.length > 0 ? (
        <View style={styles.gallery}>
          <PhotoGallery photos={activity.photos} />
        </View>
      ) : null}

      <View style={[styles.statsCard, { backgroundColor: t.surface, borderColor: t.border }]}>
        <View style={styles.statRow}>
          <Stat label="Distance" value={formatKm(activity.distanceMeters)} unit="km" big />
        </View>
        <View style={styles.divider} />
        <View style={styles.statGrid}>
          <Stat label="Moving time" value={formatDuration(activity.movingSeconds)} style={styles.cell} />
          <Stat label="Elapsed" value={formatDuration(activity.elapsedSeconds)} style={styles.cell} />
          {isRide ? (
            <Stat label="Avg speed" value={formatSpeed(avgSpeedMps)} unit="km/h" style={styles.cell} />
          ) : (
            <Stat label="Avg pace" value={formatPace(pace)} unit="/km" style={styles.cell} />
          )}
          <Stat label="Elev gain" value={formatElevation(activity.elevationGain)} unit="m" style={styles.cell} />
        </View>
      </View>

      {/* Actions */}
      <View style={styles.actions}>
        {user ? <KudosButton count={kudos.count} active={kudos.mine} onToggle={onToggleKudos} /> : null}
        <Pressable
          onPress={() => shareActivity(activity)}
          style={[styles.action, { backgroundColor: t.surfaceAlt, borderColor: t.border }]}
        >
          <Ionicons name="share-social-outline" size={17} color={t.text} />
          <Text style={[styles.actionText, { color: t.text }]}>Share</Text>
        </Pressable>
        {user ? (
          <Pressable
            onPress={() => router.push(`/segment/create?activityId=${id}`)}
            style={[styles.action, { backgroundColor: t.surfaceAlt, borderColor: t.border }]}
          >
            <Ionicons name="trophy-outline" size={17} color={t.text} />
            <Text style={[styles.actionText, { color: t.text }]}>Segment</Text>
          </Pressable>
        ) : null}
      </View>

      {/* Comments */}
      {user ? (
        <View style={styles.commentsWrap}>
          <Text style={[styles.section, { color: t.textMuted }]}>
            COMMENTS{comments.length ? ` · ${comments.length}` : ''}
          </Text>
          {comments.map((c) => (
            <View key={c.id} style={[styles.comment, { backgroundColor: t.surface, borderColor: t.border }]}>
              <View style={[styles.cAvatar, { backgroundColor: t.accent }]}>
                <Text style={styles.cAvatarText}>{c.authorName[0]?.toUpperCase() ?? 'A'}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.cName, { color: t.text }]}>{c.authorName}</Text>
                <Text style={[styles.cBody, { color: t.text }]}>{c.body}</Text>
              </View>
              {c.isMine ? (
                <Pressable onPress={() => onDeleteComment(c.id)} hitSlop={8}>
                  <Ionicons name="close" size={18} color={t.textMuted} />
                </Pressable>
              ) : (
                <Pressable onPress={() => onModerateComment(c)} hitSlop={8}>
                  <Ionicons name="ellipsis-horizontal" size={18} color={t.textMuted} />
                </Pressable>
              )}
            </View>
          ))}
          <View style={[styles.commentInputRow, { backgroundColor: t.surface, borderColor: t.border }]}>
            <TextInput
              value={commentText}
              onChangeText={setCommentText}
              placeholder="Add a comment…"
              placeholderTextColor={t.textMuted}
              style={[styles.commentInput, { color: t.text }]}
              multiline
            />
            <Pressable
              onPress={onPostComment}
              disabled={posting || !commentText.trim()}
              style={[styles.postBtn, { opacity: commentText.trim() ? 1 : 0.4 }]}
            >
              <Ionicons name="send" size={20} color={t.accent} />
            </Pressable>
          </View>
        </View>
      ) : null}
      {reportSheet}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: { padding: spacing.md, paddingBottom: spacing.sm },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  title: { fontSize: 23, fontWeight: '800' },
  when: { fontSize: 14, marginTop: 2 },
  mapWrap: { height: 300, marginHorizontal: spacing.md, borderRadius: radius.md, overflow: 'hidden' },
  map: { flex: 1 },
  gallery: { marginTop: spacing.md },
  statsCard: {
    margin: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    ...shadow.card,
  },
  statRow: { alignItems: 'center', paddingVertical: spacing.sm },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: '#8883', marginVertical: spacing.md },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: spacing.lg },
  cell: { width: '50%' },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    marginTop: spacing.xs,
  },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    height: 38,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  actionText: { fontSize: 14, fontWeight: '700' },
  commentsWrap: { padding: spacing.md, gap: spacing.sm },
  section: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0,
    marginLeft: 4,
    marginTop: spacing.sm,
  },
  comment: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  cAvatar: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  cAvatarText: { color: '#fff', fontSize: 14, fontWeight: '800' },
  cName: { fontSize: 14, fontWeight: '800' },
  cBody: { fontSize: 15, marginTop: 1 },
  commentInputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
    padding: spacing.sm,
    paddingLeft: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  commentInput: { flex: 1, fontSize: 15, maxHeight: 100, paddingVertical: spacing.sm },
  postBtn: { padding: spacing.sm },
});
