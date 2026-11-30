import React, { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/auth/AuthContext';
import { useTheme } from '@/useTheme';
import { radius, shadow, spacing } from '@/theme';
import { BlockedAthlete, getBlockedAthletes, unblockUser } from '@/lib/safety';

export default function BlockedScreen() {
  const t = useTheme();
  const { user } = useAuth();
  const [blocked, setBlocked] = useState<BlockedAthlete[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(() => {
    let active = true;
    if (!user) {
      setBlocked([]);
      setLoaded(true);
      return;
    }
    getBlockedAthletes(user.id).then((rows) => {
      if (active) {
        setBlocked(rows);
        setLoaded(true);
      }
    });
    return () => {
      active = false;
    };
  }, [user]);

  useFocusEffect(load);

  const onUnblock = async (a: BlockedAthlete) => {
    if (!user) return;
    setBusy(a.id);
    setBlocked((prev) => prev.filter((x) => x.id !== a.id));
    try {
      await unblockUser(user.id, a.id);
    } catch {
      load(); // restore on failure
    } finally {
      setBusy(null);
    }
  };

  if (loaded && blocked.length === 0) {
    return (
      <View style={[styles.empty, { backgroundColor: t.bg }]}>
        <Ionicons
          name="shield-checkmark-outline"
          size={64}
          color={t.textMuted}
          style={{ marginBottom: spacing.md }}
        />
        <Text style={[styles.emptyTitle, { color: t.text }]}>No blocked athletes</Text>
        <Text style={[styles.emptyBody, { color: t.textMuted }]}>
          Athletes you block won't see your activities or comments, and you won't
          see theirs. Block someone from their comment or activity, and they'll
          appear here.
        </Text>
      </View>
    );
  }

  return (
    <FlatList
      style={{ backgroundColor: t.bg }}
      contentContainerStyle={{ padding: spacing.md, gap: spacing.sm }}
      data={blocked}
      keyExtractor={(a) => a.id}
      renderItem={({ item }) => (
        <View style={[styles.row, { backgroundColor: t.surface, borderColor: t.border }]}>
          <View style={[styles.avatar, { backgroundColor: t.textMuted }]}>
            <Text style={styles.avatarText}>{item.displayName[0]?.toUpperCase() ?? 'A'}</Text>
          </View>
          <Text style={[styles.name, { color: t.text }]} numberOfLines={1}>
            {item.displayName}
          </Text>
          <Pressable
            onPress={() => onUnblock(item)}
            disabled={busy === item.id}
            style={[styles.unblockBtn, { backgroundColor: t.surfaceAlt, borderColor: t.border }]}
          >
            <Text style={{ color: t.accent, fontWeight: '700', fontSize: 14 }}>Unblock</Text>
          </Pressable>
        </View>
      )}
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
  avatar: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#fff', fontSize: 18, fontWeight: '800' },
  name: { flex: 1, fontSize: 16, fontWeight: '700' },
  unblockBtn: {
    paddingHorizontal: spacing.md,
    height: 38,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 96,
  },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  emptyTitle: { fontSize: 20, fontWeight: '800' },
  emptyBody: { fontSize: 15, textAlign: 'center', marginTop: spacing.sm, lineHeight: 21 },
});
