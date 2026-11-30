import React, { useCallback, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/auth/AuthContext';
import { useTheme } from '@/useTheme';
import { radius, shadow, spacing } from '@/theme';
import { getNotifications, Notification } from '@/lib/social';
import { formatWhen } from '@/utils/format';

const META: Record<Notification['kind'], { icon: keyof typeof Ionicons.glyphMap; verb: string }> = {
  kudos: { icon: 'thumbs-up', verb: 'gave kudos on' },
  comment: { icon: 'chatbubble', verb: 'commented on' },
  follow: { icon: 'person-add', verb: 'started following you' },
};

export default function NotificationsScreen() {
  const t = useTheme();
  const router = useRouter();
  const { user } = useAuth();
  const [items, setItems] = useState<Notification[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!user) {
      setItems([]);
      setLoaded(true);
      return;
    }
    const n = await getNotifications(user.id).catch(() => []);
    setItems(n);
    setLoaded(true);
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  if (loaded && items.length === 0) {
    return (
      <View style={[styles.empty, { backgroundColor: t.bg }]}>
        <Ionicons name="notifications-outline" size={64} color={t.textMuted} style={{ marginBottom: spacing.md }} />
        <Text style={[styles.emptyTitle, { color: t.text }]}>No notifications yet</Text>
        <Text style={[styles.emptyBody, { color: t.textMuted }]}>
          Kudos, comments and new followers on your activities will show up here.
        </Text>
      </View>
    );
  }

  return (
    <FlatList
      style={{ backgroundColor: t.bg }}
      contentContainerStyle={{ padding: spacing.md, gap: spacing.sm }}
      data={items}
      keyExtractor={(n) => n.id}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={t.accent} />}
      renderItem={({ item }) => {
        const meta = META[item.kind];
        const tappable = !!item.activityId;
        return (
          <Pressable
            onPress={tappable ? () => router.push(`/activity/${item.activityId}`) : undefined}
            disabled={!tappable}
            style={[styles.row, { backgroundColor: t.surface, borderColor: t.border }]}
          >
            <View style={[styles.iconWrap, { backgroundColor: t.surfaceAlt }]}>
              <Ionicons name={meta.icon} size={18} color={t.accent} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.text, { color: t.text }]}>
                <Text style={{ fontWeight: '800' }}>{item.actorName}</Text>
                {` ${meta.verb}`}
                {item.activityTitle ? <Text style={{ fontWeight: '700' }}>{` ${item.activityTitle}`}</Text> : ''}
              </Text>
              <Text style={[styles.when, { color: t.textMuted }]}>{formatWhen(item.createdAt)}</Text>
            </View>
            {tappable ? <Ionicons name="chevron-forward" size={16} color={t.textMuted} /> : null}
          </Pressable>
        );
      }}
    />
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
  iconWrap: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  text: { fontSize: 15, lineHeight: 20 },
  when: { fontSize: 12, marginTop: 2 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  emptyTitle: { fontSize: 20, fontWeight: '800' },
  emptyBody: { fontSize: 15, textAlign: 'center', marginTop: spacing.sm, lineHeight: 21 },
});
