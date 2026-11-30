import React, { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/auth/AuthContext';
import { useTheme } from '@/useTheme';
import { radius, shadow, spacing } from '@/theme';
import { AthleteRow, follow, listAthletes, unfollow } from '@/lib/social';
import { blockUser } from '@/lib/safety';
import { confirmBlock, contentActionMenu } from '@/utils/moderation';
import { useReportSheet } from '@/components/ReportSheet';

export default function AthletesScreen() {
  const t = useTheme();
  const { user } = useAuth();
  const [athletes, setAthletes] = useState<AthleteRow[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const { openReport, reportSheet } = useReportSheet(user?.id);

  const load = useCallback(() => {
    let active = true;
    if (!user) {
      setAthletes([]);
      setLoaded(true);
      return;
    }
    listAthletes(user.id).then((rows) => {
      if (active) {
        setAthletes(rows);
        setLoaded(true);
      }
    });
    return () => {
      active = false;
    };
  }, [user]);

  useFocusEffect(load);

  const toggle = async (a: AthleteRow) => {
    if (!user) return;
    setBusy(a.id);
    // Optimistic flip.
    setAthletes((prev) =>
      prev.map((x) => (x.id === a.id ? { ...x, isFollowing: !x.isFollowing } : x))
    );
    try {
      if (a.isFollowing) await unfollow(user.id, a.id);
      else await follow(user.id, a.id);
    } catch {
      // Revert on failure.
      setAthletes((prev) =>
        prev.map((x) => (x.id === a.id ? { ...x, isFollowing: a.isFollowing } : x))
      );
    } finally {
      setBusy(null);
    }
  };

  const onModerate = (a: AthleteRow) => {
    if (!user) return;
    contentActionMenu({
      name: a.displayName,
      onReport: () =>
        openReport({ type: 'user', id: a.id, userId: a.id, label: a.displayName }),
      onBlock: () =>
        confirmBlock(a.displayName, async () => {
          setAthletes((prev) => prev.filter((x) => x.id !== a.id));
          try {
            await blockUser(user.id, a.id);
          } catch {
            load();
          }
        }),
    });
  };

  const others = athletes.filter((a) => !a.isMe);

  if (loaded && others.length === 0) {
    return (
      <View style={[styles.empty, { backgroundColor: t.bg }]}>
        <Ionicons name="people-outline" size={64} color={t.textMuted} style={{ marginBottom: spacing.md }} />
        <Text style={[styles.emptyTitle, { color: t.text }]}>No other athletes yet</Text>
        <Text style={[styles.emptyBody, { color: t.textMuted }]}>
          When friends sign up for Stridr, they'll appear here to follow.
        </Text>
      </View>
    );
  }

  const list = (
    <FlatList
      style={{ backgroundColor: t.bg }}
      contentContainerStyle={{ padding: spacing.md, gap: spacing.sm }}
      data={others}
      keyExtractor={(a) => a.id}
      renderItem={({ item }) => (
        <View style={[styles.row, { backgroundColor: t.surface, borderColor: t.border }]}>
          <View style={[styles.avatar, { backgroundColor: t.accent }]}>
            <Text style={styles.avatarText}>{item.displayName[0]?.toUpperCase() ?? 'A'}</Text>
          </View>
          <Text style={[styles.name, { color: t.text }]} numberOfLines={1}>
            {item.displayName}
          </Text>
          <Pressable
            onPress={() => toggle(item)}
            disabled={busy === item.id}
            style={[
              styles.followBtn,
              item.isFollowing
                ? { backgroundColor: t.surfaceAlt, borderColor: t.border }
                : { backgroundColor: t.accent, borderColor: t.accent },
            ]}
          >
            <Ionicons
              name={item.isFollowing ? 'checkmark' : 'person-add'}
              size={15}
              color={item.isFollowing ? t.text : t.accentText}
            />
            <Text
              style={{
                color: item.isFollowing ? t.text : t.accentText,
                fontWeight: '700',
                fontSize: 14,
              }}
            >
              {item.isFollowing ? 'Following' : 'Follow'}
            </Text>
          </Pressable>
          <Pressable onPress={() => onModerate(item)} hitSlop={8} style={styles.moreBtn}>
            <Ionicons name="ellipsis-vertical" size={18} color={t.textMuted} />
          </Pressable>
        </View>
      )}
    />
  );

  return (
    <View style={{ flex: 1 }}>
      {list}
      {reportSheet}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    ...shadow.card,
  },
  avatar: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#fff', fontSize: 18, fontWeight: '800' },
  name: { flex: 1, fontSize: 16, fontWeight: '700' },
  followBtn: {
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: spacing.md,
    height: 38,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 104,
  },
  moreBtn: { padding: spacing.xs },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  emoji: { fontSize: 52, marginBottom: spacing.md },
  emptyTitle: { fontSize: 20, fontWeight: '800' },
  emptyBody: { fontSize: 15, textAlign: 'center', marginTop: spacing.sm, lineHeight: 21 },
});
