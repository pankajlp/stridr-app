import React, { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as Location from 'expo-location';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { MAX_PHOTOS, pickPhotos } from '@/utils/photos';
import { RouteMap } from '@/components/RouteMap';
import { Stat } from '@/components/Stat';
import { useTracker } from '@/tracking/useTracker';
import { useTheme } from '@/useTheme';
import { mono, radius, shadow, spacing } from '@/theme';
import { SPORTS, SportType } from '@/types';

/** Optional target for a session; drives the live progress bar. */
type Goal = { key: string; label: string; kind: 'open' | 'distance' | 'time'; target: number };
const GOALS: Goal[] = [
  { key: 'open', label: 'Open', kind: 'open', target: 0 },
  { key: '5k', label: '5 km', kind: 'distance', target: 5000 },
  { key: '30m', label: '30 min', kind: 'time', target: 1800 },
];
import { listActivities, saveActivity } from '@/db/database';
import { useAuth } from '@/auth/AuthContext';
import { recordEffortsForActivity } from '@/lib/segments';
import { refreshMyChallengeProgress } from '@/lib/challenges';
import {
  formatDistance,
  formatDuration,
  formatElevation,
  formatKm,
  formatPace,
} from '@/utils/format';

type Draft = Awaited<ReturnType<ReturnType<typeof useTracker>['stop']>>;

export default function RecordScreen() {
  const t = useTheme();
  const router = useRouter();
  const auth = useAuth();
  const tracker = useTracker();
  const [sport, setSport] = useState<SportType>('run');
  const [goalKey, setGoalKey] = useState('open');
  const goal = GOALS.find((g) => g.key === goalKey) ?? GOALS[0];
  const [draft, setDraft] = useState<Draft | null>(null);
  const [title, setTitle] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [showBgDisclosure, setShowBgDisclosure] = useState(false);

  const { status, permission, path, stats } = tracker;
  const isLive = status === 'recording' || status === 'paused';

  const onStart = async () => {
    // Google Play requires a prominent in-app disclosure before requesting
    // background location. Show it the first time (until "Allow all the time"
    // is granted); once granted we go straight to recording.
    const bg = await Location.getBackgroundPermissionsAsync().catch(() => null);
    if (!bg || bg.status !== 'granted') {
      setShowBgDisclosure(true);
      return;
    }
    await tracker.start(sport);
  };

  const onAllowBackground = async () => {
    setShowBgDisclosure(false);
    await tracker.start(sport, { background: true });
  };

  const onForegroundOnly = async () => {
    setShowBgDisclosure(false);
    await tracker.start(sport, { background: false });
  };

  const onFinish = async () => {
    const result = await tracker.stop();
    setDraft(result);
    const label = SPORTS.find((s) => s.type === result.sport)?.label ?? 'Activity';
    const hour = new Date().getHours();
    const part = hour < 12 ? 'Morning' : hour < 17 ? 'Afternoon' : 'Evening';
    setTitle(`${part} ${label}`);
  };

  const onAddPhotos = async () => {
    const next = await pickPhotos(photos);
    setPhotos(next);
  };

  const onRemovePhoto = (uri: string) => {
    setPhotos((prev) => prev.filter((p) => p !== uri));
  };

  const onSave = async () => {
    if (!draft) return;
    setSaving(true);
    const id = `${draft.startedAt}-${Math.random().toString(36).slice(2, 8)}`;
    const saved = {
      id,
      sport: draft.sport,
      title: title.trim() || 'Activity',
      startedAt: draft.startedAt,
      movingSeconds: draft.movingSeconds,
      elapsedSeconds: draft.elapsedSeconds,
      distanceMeters: draft.distanceMeters,
      elevationGain: draft.elevationGain,
      path: draft.path,
      photos,
    };
    await saveActivity(saved);
    setSaving(false);
    setDraft(null);
    setTitle('');
    setPhotos([]);
    // Push to the cloud + match against segment leaderboards (both no-op if
    // signed out). Sync first so the activity row exists for any efforts.
    if (auth.user) {
      const uid = auth.user.id;
      void auth.runSync().then(async () => {
        await recordEffortsForActivity(saved, uid).catch(() => {});
        // Update any joined challenge progress from all local activities.
        await refreshMyChallengeProgress(await listActivities(), uid).catch(() => {});
      });
    }
    router.push(`/summary/${id}`);
  };

  const onDiscard = () => {
    setDraft(null);
    setTitle('');
    setPhotos([]);
  };

  // ---- Save summary sheet ----
  if (draft) {
    return (
      <SafeAreaView style={[styles.fill, { backgroundColor: t.bg }]} edges={['top']}>
        <View style={styles.saveHeader}>
          <Text style={[styles.saveTitle, { color: t.text }]}>Save activity</Text>
        </View>
        <View style={{ height: 220 }}>
          <RouteMap path={draft.path} fit endpoints style={styles.fill} />
        </View>
        <View style={styles.savePanel}>
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="Activity title"
            placeholderTextColor={t.textMuted}
            style={[
              styles.input,
              { color: t.text, backgroundColor: t.surface, borderColor: t.border },
            ]}
          />
          <View style={styles.summaryRow}>
            <Stat label="Distance" value={formatKm(draft.distanceMeters)} unit="km" />
            <Stat label="Time" value={formatDuration(draft.movingSeconds)} />
            <Stat label="Elev" value={formatElevation(draft.elevationGain)} unit="m" />
          </View>

          {/* Photos */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.photoRow}
          >
            {photos.map((uri) => (
              <View key={uri} style={styles.photoThumb}>
                <Image source={{ uri }} style={styles.photoImg} />
                <Pressable
                  onPress={() => onRemovePhoto(uri)}
                  hitSlop={8}
                  style={styles.photoRemove}
                >
                  <Ionicons name="close" size={15} color="#fff" />
                </Pressable>
              </View>
            ))}
            {photos.length < MAX_PHOTOS ? (
              <Pressable
                onPress={onAddPhotos}
                style={[styles.photoAdd, { borderColor: t.border, backgroundColor: t.surface }]}
              >
                <Ionicons name="camera-outline" size={24} color={t.textMuted} />
                <Text style={[styles.photoAddText, { color: t.textMuted }]}>
                  {photos.length ? 'Add' : 'Add photos'}
                </Text>
              </Pressable>
            ) : null}
          </ScrollView>
          <View style={styles.saveButtons}>
            <Pressable
              onPress={onDiscard}
              style={[styles.btn, styles.btnGhost, { borderColor: t.border }]}
            >
              <Text style={[styles.btnGhostText, { color: t.text }]}>Discard</Text>
            </Pressable>
            <Pressable
              onPress={onSave}
              disabled={saving}
              style={[styles.btn, { backgroundColor: t.accent, flex: 1 }]}
            >
              {saving ? (
                <ActivityIndicator color={t.accentText} />
              ) : (
                <Text style={[styles.btnText, { color: t.accentText }]}>Save</Text>
              )}
            </Pressable>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <View style={styles.fill}>
      <RouteMap path={path} follow={isLive} style={styles.map} />

      {/* Permission denied banner */}
      {permission === 'denied' && (
        <SafeAreaView edges={['top']} style={styles.bannerWrap} pointerEvents="box-none">
          <Pressable
            onPress={() => Linking.openSettings()}
            style={[styles.banner, { backgroundColor: t.surface, borderColor: t.border }]}
          >
            <Text style={{ color: t.text, fontWeight: '600' }}>
              Location permission needed — tap to open Settings
            </Text>
          </Pressable>
        </SafeAreaView>
      )}

      {/* Bottom control panel */}
      <SafeAreaView edges={['bottom']} style={styles.controls} pointerEvents="box-none">
        <View style={[styles.panel, { backgroundColor: t.surface, borderColor: t.border }]}>
          {isLive ? (
            <>
              {goal.kind !== 'open' ? (
                <View style={styles.goalProgress}>
                  <View style={styles.goalProgressHead}>
                    <Text style={[styles.goalLabel, { color: t.textMuted }]}>
                      GOAL · {goal.label}
                    </Text>
                    <Text style={{ color: t.text, fontWeight: '700', fontSize: 12 }}>
                      {goal.kind === 'distance'
                        ? `${formatKm(stats.distanceMeters)} / ${(goal.target / 1000).toFixed(0)} km`
                        : `${formatDuration(stats.movingSeconds)} / ${formatDuration(goal.target)}`}
                    </Text>
                  </View>
                  <View style={[styles.goalTrack, { backgroundColor: t.border }]}>
                    <View
                      style={{
                        width: `${Math.min(100, ((goal.kind === 'distance' ? stats.distanceMeters : stats.movingSeconds) / goal.target) * 100)}%`,
                        height: 6,
                        borderRadius: 3,
                        backgroundColor: t.accent,
                      }}
                    />
                  </View>
                </View>
              ) : null}
              <View style={styles.heroRow}>
                <Stat label="Distance" value={formatKm(stats.distanceMeters)} unit="km" big />
              </View>
              <View style={styles.liveRow}>
                <Stat label="Time" value={formatDuration(stats.movingSeconds)} />
                <Stat label="Avg pace" value={formatPace(stats.avgPace)} unit="/km" />
                <Stat label="Elev gain" value={formatElevation(stats.elevationGain)} unit="m" />
              </View>
              <View style={styles.liveButtons}>
                {status === 'recording' ? (
                  <Pressable
                    onPress={tracker.pause}
                    style={[styles.circleBtn, { backgroundColor: t.surfaceAlt, borderColor: t.border }]}
                  >
                    <Ionicons name="pause" size={26} color={t.text} />
                    <Text style={[styles.circleLabel, { color: t.text }]}>Pause</Text>
                  </Pressable>
                ) : (
                  <Pressable
                    onPress={tracker.resume}
                    style={[styles.circleBtn, { backgroundColor: t.accent, borderColor: t.accent }]}
                  >
                    <Ionicons name="play" size={26} color={t.accentText} />
                    <Text style={[styles.circleLabel, { color: t.accentText }]}>Resume</Text>
                  </Pressable>
                )}
                <Pressable
                  onPress={onFinish}
                  style={[styles.circleBtn, styles.finishBtn]}
                >
                  <Ionicons name="flag" size={24} color="#fff" />
                  <Text style={[styles.circleLabel, { color: '#fff' }]}>Finish</Text>
                </Pressable>
              </View>
            </>
          ) : (
            <>
              <View style={styles.sportRow}>
                {SPORTS.map((s) => {
                  const active = s.type === sport;
                  return (
                    <Pressable
                      key={s.type}
                      onPress={() => setSport(s.type)}
                      style={[
                        styles.sportChip,
                        {
                          backgroundColor: active ? t.accent : t.surfaceAlt,
                          borderColor: active ? t.accent : t.border,
                        },
                      ]}
                    >
                      <MaterialCommunityIcons
                        name={s.mci as keyof typeof MaterialCommunityIcons.glyphMap}
                        size={22}
                        color={active ? t.accentText : t.textMuted}
                      />
                      <Text
                        style={{
                          color: active ? t.accentText : t.textMuted,
                          fontWeight: '700',
                          fontSize: 12,
                        }}
                      >
                        {s.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              <View style={styles.goalRow}>
                <Text style={[styles.goalLabel, { color: t.textMuted }]}>GOAL</Text>
                <View style={styles.goalChips}>
                  {GOALS.map((g) => {
                    const active = g.key === goalKey;
                    return (
                      <Pressable
                        key={g.key}
                        onPress={() => setGoalKey(g.key)}
                        style={[
                          styles.goalChip,
                          {
                            borderColor: active ? t.accent : t.border,
                            backgroundColor: active ? t.surfaceAlt : 'transparent',
                          },
                        ]}
                      >
                        <Text
                          style={{
                            color: active ? t.accent : t.textMuted,
                            fontWeight: '700',
                            fontSize: 13,
                          }}
                        >
                          {g.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
              <Pressable
                onPress={onStart}
                disabled={status === 'requesting'}
                style={[styles.startBtn, { backgroundColor: t.accent }]}
              >
                {status === 'requesting' ? (
                  <ActivityIndicator color={t.accentText} />
                ) : (
                  <>
                    <Ionicons name="play" size={22} color="#fff" />
                    <Text style={styles.startText}>
                      {`START ${(SPORTS.find((s) => s.type === sport)?.label ?? '').toUpperCase()}`}
                    </Text>
                  </>
                )}
              </Pressable>
            </>
          )}
        </View>
      </SafeAreaView>

      {/* Prominent background-location disclosure (Google Play requirement) */}
      <Modal
        visible={showBgDisclosure}
        transparent
        animationType="fade"
        onRequestClose={() => setShowBgDisclosure(false)}
      >
        <View style={styles.discBackdrop}>
          <View style={[styles.discCard, { backgroundColor: t.surface, borderColor: t.border }]}>
            <View style={[styles.discIcon, { backgroundColor: t.accent }]}>
              <Ionicons name="location" size={26} color={t.accentText} />
            </View>
            <Text style={[styles.discTitle, { color: t.text }]}>Location while recording</Text>
            <Text style={[styles.discBody, { color: t.textMuted }]}>
              Stridr collects location data to record your route and show it on the map —{' '}
              <Text style={{ fontWeight: '700', color: t.text }}>
                even when the app is closed or not in use
              </Text>{' '}
              — so tracking keeps working with your screen off. On the next screen, choose{' '}
              <Text style={{ fontWeight: '700', color: t.text }}>“Allow all the time”</Text>.
              {'\n\n'}Your location is stored on your device and only synced to your account if you
              sign in. It is never sold or shared for ads.
            </Text>
            <Pressable
              onPress={onAllowBackground}
              style={[styles.discBtn, { backgroundColor: t.accent }]}
            >
              <Text style={[styles.discBtnText, { color: t.accentText }]}>Continue</Text>
            </Pressable>
            <Pressable onPress={onForegroundOnly} style={styles.discBtnGhost}>
              <Text style={[styles.discBtnGhostText, { color: t.textMuted }]}>
                Record with app open only
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  map: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  controls: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  panel: {
    margin: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    gap: spacing.lg,
    ...shadow.floating,
  },
  heroRow: { alignItems: 'center' },
  liveRow: { flexDirection: 'row', justifyContent: 'space-between' },
  liveButtons: { flexDirection: 'row', justifyContent: 'center', gap: spacing.lg },
  circleBtn: {
    width: 92,
    height: 92,
    borderRadius: 46,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    borderWidth: 1,
  },
  finishBtn: { backgroundColor: '#EF4444', borderColor: '#EF4444' },
  circleLabel: { fontSize: 13, fontWeight: '800' },
  sportRow: { flexDirection: 'row', gap: spacing.sm, justifyContent: 'space-between' },
  goalRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  goalLabel: { fontFamily: mono, fontSize: 10, fontWeight: '700', letterSpacing: 1 },
  goalChips: { flex: 1, flexDirection: 'row', gap: spacing.sm, justifyContent: 'flex-end' },
  goalChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  goalProgress: { gap: spacing.sm },
  goalProgressHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  goalTrack: { height: 6, borderRadius: 3, overflow: 'hidden' },
  sportChip: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderRadius: radius.sm,
    gap: 2,
    borderWidth: 1,
  },
  sportEmoji: { fontSize: 20 },
  startBtn: {
    height: 64,
    borderRadius: radius.md,
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  startText: { color: '#fff', fontSize: 20, fontWeight: '900', letterSpacing: 0 },
  bannerWrap: { position: 'absolute', top: 0, left: 0, right: 0, padding: spacing.md },
  banner: {
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  saveHeader: { padding: spacing.md, alignItems: 'center' },
  saveTitle: { fontSize: 18, fontWeight: '800' },
  savePanel: { padding: spacing.md, gap: spacing.lg },
  input: {
    height: 52,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    fontSize: 16,
    fontWeight: '600',
  },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between' },
  photoRow: { gap: spacing.sm, paddingRight: spacing.md },
  photoThumb: { width: 88, height: 88, borderRadius: radius.md, overflow: 'hidden' },
  photoImg: { width: '100%', height: '100%' },
  photoRemove: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#000A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoAdd: {
    width: 88,
    height: 88,
    borderRadius: radius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  photoAddText: { fontSize: 12, fontWeight: '700' },
  saveButtons: { flexDirection: 'row', gap: spacing.md },
  btn: {
    height: 54,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  btnText: { fontSize: 16, fontWeight: '800' },
  btnGhost: { borderWidth: 1 },
  btnGhostText: { fontSize: 16, fontWeight: '700' },
  discBackdrop: {
    flex: 1,
    backgroundColor: '#000A',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  discCard: {
    width: '100%',
    maxWidth: 420,
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.lg,
    alignItems: 'center',
    ...shadow.floating,
  },
  discIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  discTitle: { fontSize: 19, fontWeight: '800', marginBottom: spacing.sm },
  discBody: { fontSize: 14, lineHeight: 20, textAlign: 'center', marginBottom: spacing.lg },
  discBtn: {
    width: '100%',
    height: 50,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  discBtnText: { fontSize: 16, fontWeight: '800' },
  discBtnGhost: { paddingVertical: spacing.md },
  discBtnGhostText: { fontSize: 14, fontWeight: '700' },
});
