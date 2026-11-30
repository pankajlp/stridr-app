import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { RouteMap } from '@/components/RouteMap';
import { useTheme } from '@/useTheme';
import { radius, spacing } from '@/theme';
import { useAuth } from '@/auth/AuthContext';
import { Activity } from '@/types';
import { getActivity, listActivities } from '@/db/database';
import { createSegment, recordEffortsForSegment } from '@/lib/segments';

export default function CreateSegmentScreen() {
  const t = useTheme();
  const router = useRouter();
  const { activityId } = useLocalSearchParams<{ activityId: string }>();
  const { user } = useAuth();
  const [activity, setActivity] = useState<Activity | null>(null);
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getActivity(String(activityId)).then((a) => {
      if (a) {
        setActivity(a);
        setName(`${a.title} segment`);
      }
    });
  }, [activityId]);

  const onSave = async () => {
    if (!activity || !user) return;
    setSaving(true);
    setError(null);
    try {
      const segId = await createSegment(name, activity.sport, activity.path, user.id);
      if (!segId) throw new Error('Could not create segment');
      // Record efforts for this and any other matching local activities.
      const locals = await listActivities();
      await recordEffortsForSegment(segId, activity.path.map((p) => ({ lat: p.lat, lng: p.lng })), locals, user.id);
      router.replace(`/segment/${segId}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to create segment');
      setSaving(false);
    }
  };

  return (
    <ScrollView style={{ backgroundColor: t.bg }} contentContainerStyle={{ padding: spacing.md, gap: spacing.md }}>
      <Stack.Screen options={{ title: 'Create segment' }} />

      <Text style={[styles.help, { color: t.textMuted }]}>
        Turn this route into a segment. Anyone who runs or rides it will be timed
        and ranked on its leaderboard.
      </Text>

      {activity && activity.path.length > 1 ? (
        <View style={styles.mapWrap}>
          <RouteMap path={activity.path} fit endpoints style={{ flex: 1 }} />
        </View>
      ) : null}

      <TextInput
        value={name}
        onChangeText={setName}
        placeholder="Segment name"
        placeholderTextColor={t.textMuted}
        style={[styles.input, { color: t.text, backgroundColor: t.surface, borderColor: t.border }]}
      />

      {error ? <Text style={{ color: '#E5484D', fontWeight: '600' }}>{error}</Text> : null}

      <Pressable
        onPress={onSave}
        disabled={saving || !activity || !user}
        style={[styles.btn, { backgroundColor: t.accent, opacity: activity && user ? 1 : 0.5 }]}
      >
        {saving ? (
          <ActivityIndicator color={t.accentText} />
        ) : (
          <Text style={styles.btnText}>Create segment</Text>
        )}
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  help: { fontSize: 15, lineHeight: 21 },
  mapWrap: { height: 240, borderRadius: radius.md, overflow: 'hidden' },
  input: {
    height: 52,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    fontSize: 16,
    fontWeight: '600',
  },
  btn: {
    height: 54,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '800' },
});
