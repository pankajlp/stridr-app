import React, { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { useTheme } from '@/useTheme';
import { radius, spacing } from '@/theme';
import { useAuth } from '@/auth/AuthContext';
import { SportType } from '@/types';
import { createClub } from '@/lib/clubs';

const SPORTS: (SportType | 'all')[] = ['all', 'run', 'ride', 'walk', 'hike'];

export default function CreateClubScreen() {
  const t = useTheme();
  const router = useRouter();
  const { user } = useAuth();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [sport, setSport] = useState<SportType | 'all'>('all');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onCreate = async () => {
    if (!user) return;
    if (!name.trim()) {
      setError('Give your club a name.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const id = await createClub({ name, description, sport }, user.id);
      if (!id) throw new Error('Could not create club');
      router.replace(`/club/${id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to create club');
      setSaving(false);
    }
  };

  return (
    <ScrollView style={{ backgroundColor: t.bg }} contentContainerStyle={{ padding: spacing.md, gap: spacing.lg }}>
      <Stack.Screen options={{ title: 'New club' }} />

      <TextInput
        value={name}
        onChangeText={setName}
        placeholder="Club name"
        placeholderTextColor={t.textMuted}
        style={[styles.input, { color: t.text, backgroundColor: t.surface, borderColor: t.border }]}
      />
      <TextInput
        value={description}
        onChangeText={setDescription}
        placeholder="Description (optional)"
        placeholderTextColor={t.textMuted}
        multiline
        style={[styles.input, styles.multiline, { color: t.text, backgroundColor: t.surface, borderColor: t.border }]}
      />

      <View style={{ gap: spacing.sm }}>
        <Text style={[styles.label, { color: t.textMuted }]}>SPORT</Text>
        <View style={styles.chips}>
          {SPORTS.map((s) => (
            <Pressable
              key={s}
              onPress={() => setSport(s)}
              style={[styles.chip, { backgroundColor: sport === s ? t.accent : t.surfaceAlt }]}
            >
              <Text style={{ color: sport === s ? '#fff' : t.textMuted, fontWeight: '700', fontSize: 13 }}>
                {s === 'all' ? 'All' : s[0].toUpperCase() + s.slice(1)}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      {error ? <Text style={{ color: '#E5484D', fontWeight: '600' }}>{error}</Text> : null}

      <Pressable onPress={onCreate} disabled={saving} style={[styles.btn, { backgroundColor: t.accent }]}>
        {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>Create club</Text>}
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  input: {
    minHeight: 52,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    fontSize: 16,
    fontWeight: '600',
  },
  multiline: { minHeight: 96, textAlignVertical: 'top' },
  label: { fontSize: 12, fontWeight: '700', letterSpacing: 0, marginLeft: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: { paddingHorizontal: spacing.md, height: 40, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  btn: { height: 54, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '800' },
});
