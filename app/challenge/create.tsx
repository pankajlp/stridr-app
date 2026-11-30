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
import { ChallengeMetric, createChallenge } from '@/lib/challenges';

const METRICS: { key: ChallengeMetric; label: string; unit: string }[] = [
  { key: 'distance', label: 'Distance', unit: 'km' },
  { key: 'elevation', label: 'Elevation', unit: 'm' },
  { key: 'time', label: 'Time', unit: 'min' },
];
const SPORTS: (SportType | 'all')[] = ['all', 'run', 'ride', 'walk', 'hike'];
const DURATIONS = [
  { label: '7 days', days: 7 },
  { label: '30 days', days: 30 },
  { label: '90 days', days: 90 },
];

export default function CreateChallengeScreen() {
  const t = useTheme();
  const router = useRouter();
  const { user } = useAuth();
  const [name, setName] = useState('');
  const [metric, setMetric] = useState<ChallengeMetric>('distance');
  const [goal, setGoal] = useState('');
  const [sport, setSport] = useState<SportType | 'all'>('all');
  const [days, setDays] = useState(30);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const unit = METRICS.find((m) => m.key === metric)!.unit;

  const onCreate = async () => {
    if (!user) return;
    const g = parseFloat(goal);
    if (!name.trim() || !isFinite(g) || g <= 0) {
      setError('Enter a name and a positive goal.');
      return;
    }
    setSaving(true);
    setError(null);
    // Convert goal into base units (metres / metres / seconds).
    const goalBase = metric === 'distance' ? g * 1000 : metric === 'time' ? g * 60 : g;
    const startsAt = Date.now();
    const endsAt = startsAt + days * 86400000;
    try {
      const id = await createChallenge(
        { name, sport, metric, goal: goalBase, startsAt, endsAt },
        user.id
      );
      if (!id) throw new Error('Could not create challenge');
      router.replace(`/challenge/${id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to create challenge');
      setSaving(false);
    }
  };

  const Chip = ({ active, label, onPress }: { active: boolean; label: string; onPress: () => void }) => (
    <Pressable
      onPress={onPress}
      style={[styles.chip, { backgroundColor: active ? t.accent : t.surfaceAlt }]}
    >
      <Text style={{ color: active ? '#fff' : t.textMuted, fontWeight: '700', fontSize: 13 }}>{label}</Text>
    </Pressable>
  );

  return (
    <ScrollView style={{ backgroundColor: t.bg }} contentContainerStyle={{ padding: spacing.md, gap: spacing.lg }}>
      <Stack.Screen options={{ title: 'New challenge' }} />

      <TextInput
        value={name}
        onChangeText={setName}
        placeholder="Challenge name (e.g. August 50K)"
        placeholderTextColor={t.textMuted}
        style={[styles.input, { color: t.text, backgroundColor: t.surface, borderColor: t.border }]}
      />

      <View style={styles.field}>
        <Text style={[styles.label, { color: t.textMuted }]}>METRIC</Text>
        <View style={styles.chips}>
          {METRICS.map((m) => (
            <Chip key={m.key} active={metric === m.key} label={m.label} onPress={() => setMetric(m.key)} />
          ))}
        </View>
      </View>

      <View style={styles.field}>
        <Text style={[styles.label, { color: t.textMuted }]}>GOAL ({unit})</Text>
        <TextInput
          value={goal}
          onChangeText={setGoal}
          placeholder={`Target in ${unit}`}
          placeholderTextColor={t.textMuted}
          keyboardType="numeric"
          style={[styles.input, { color: t.text, backgroundColor: t.surface, borderColor: t.border }]}
        />
      </View>

      <View style={styles.field}>
        <Text style={[styles.label, { color: t.textMuted }]}>SPORT</Text>
        <View style={styles.chips}>
          {SPORTS.map((s) => (
            <Chip key={s} active={sport === s} label={s === 'all' ? 'All' : s[0].toUpperCase() + s.slice(1)} onPress={() => setSport(s)} />
          ))}
        </View>
      </View>

      <View style={styles.field}>
        <Text style={[styles.label, { color: t.textMuted }]}>DURATION</Text>
        <View style={styles.chips}>
          {DURATIONS.map((d) => (
            <Chip key={d.days} active={days === d.days} label={d.label} onPress={() => setDays(d.days)} />
          ))}
        </View>
      </View>

      {error ? <Text style={{ color: '#E5484D', fontWeight: '600' }}>{error}</Text> : null}

      <Pressable onPress={onCreate} disabled={saving} style={[styles.btn, { backgroundColor: t.accent }]}>
        {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>Create challenge</Text>}
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  input: {
    height: 52,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    fontSize: 16,
    fontWeight: '600',
  },
  field: { gap: spacing.sm },
  label: { fontSize: 12, fontWeight: '700', letterSpacing: 0, marginLeft: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: { paddingHorizontal: spacing.md, height: 40, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  btn: { height: 54, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', marginTop: spacing.sm },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '800' },
});
