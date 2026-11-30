import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/useTheme';
import { radius, shadow, spacing } from '@/theme';
import { useAuth } from '@/auth/AuthContext';
import { Club, getClub, getClubMembers, joinClub, leaveClub, Member } from '@/lib/clubs';

export default function ClubDetail() {
  const t = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const [club, setClub] = useState<Club | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    if (!user) return;
    setClub(await getClub(String(id)));
    setMembers(await getClubMembers(String(id), user.id));
  }, [id, user]);

  useFocusEffect(
    useCallback(() => {
      refresh().catch(() => {});
    }, [refresh])
  );

  const joined = members.some((m) => m.isMe);

  const onToggle = async () => {
    if (!user || !club) return;
    setBusy(true);
    try {
      if (joined) await leaveClub(club.id, user.id);
      else await joinClub(club.id, user.id);
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  if (!club) return <View style={[styles.center, { backgroundColor: t.bg }]} />;

  return (
    <ScrollView style={{ backgroundColor: t.bg }} contentContainerStyle={{ paddingBottom: spacing.xl }}>
      <Stack.Screen options={{ title: 'Club' }} />

      <View style={styles.header}>
        <View style={[styles.icon, { backgroundColor: t.accent }]}>
          <Ionicons name="people" size={34} color="#fff" />
        </View>
        <Text style={[styles.title, { color: t.text }]}>{club.name}</Text>
        <Text style={[styles.sub, { color: t.textMuted }]}>
          {members.length} {members.length === 1 ? 'member' : 'members'}
          {club.sport !== 'all' ? ` · ${club.sport}` : ''}
        </Text>
        {club.description ? (
          <Text style={[styles.desc, { color: t.text }]}>{club.description}</Text>
        ) : null}
      </View>

      <Pressable
        onPress={onToggle}
        disabled={busy}
        style={[
          styles.joinBtn,
          joined
            ? { backgroundColor: t.surfaceAlt, borderColor: t.border, borderWidth: 1 }
            : { backgroundColor: t.accent },
        ]}
      >
        {busy ? (
          <ActivityIndicator color={joined ? t.text : '#fff'} />
        ) : (
          <Text style={{ color: joined ? t.text : '#fff', fontWeight: '800', fontSize: 16 }}>
            {joined ? 'Leave club' : 'Join club'}
          </Text>
        )}
      </Pressable>

      <Text style={[styles.section, { color: t.textMuted }]}>MEMBERS</Text>
      <View style={[styles.board, { backgroundColor: t.surface, borderColor: t.border }]}>
        {members.length === 0 ? (
          <Text style={[styles.empty, { color: t.textMuted }]}>No members yet.</Text>
        ) : (
          members.map((m, i) => (
            <View
              key={m.userId}
              style={[
                styles.member,
                i > 0 && { borderTopColor: t.border, borderTopWidth: 1 },
              ]}
            >
              <View style={[styles.avatar, { backgroundColor: t.accent }]}>
                <Text style={styles.avatarText}>{m.name[0]?.toUpperCase() ?? 'A'}</Text>
              </View>
              <Text style={[styles.name, { color: t.text }]} numberOfLines={1}>
                {m.name}{m.isMe ? '  (you)' : ''}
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
  header: { padding: spacing.lg, alignItems: 'center', gap: 6 },
  icon: { width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.sm },
  title: { fontSize: 24, fontWeight: '800', textAlign: 'center' },
  sub: { fontSize: 14 },
  desc: { fontSize: 15, textAlign: 'center', marginTop: spacing.sm, lineHeight: 21 },
  joinBtn: { marginHorizontal: spacing.md, height: 54, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  section: { fontSize: 12, fontWeight: '700', letterSpacing: 0, marginTop: spacing.lg, marginLeft: spacing.md + 4, marginBottom: spacing.sm },
  board: {
    marginHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    overflow: 'hidden',
    ...shadow.card,
  },
  empty: { padding: spacing.lg, fontSize: 14, textAlign: 'center' },
  member: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  avatar: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#fff', fontSize: 16, fontWeight: '800' },
  name: { flex: 1, fontSize: 16, fontWeight: '700' },
});
