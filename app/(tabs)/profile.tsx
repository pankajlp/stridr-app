import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/useTheme';
import { mono, radius, shadow, spacing } from '@/theme';
import { getDirtyRows, lifetimeTotals, LifetimeTotals, listActivities } from '@/db/database';
import { Activity } from '@/types';
import { formatDistance, formatDuration, formatElevation, formatWhen } from '@/utils/format';
import { computeRecords } from '@/utils/records';
import { TrainingChart } from '@/components/TrainingChart';
import { ThemeMode, useThemeMode } from '@/themeMode';
import { useAuth } from '@/auth/AuthContext';

const APPEARANCE: { key: ThemeMode; label: string }[] = [
  { key: 'system', label: 'System' },
  { key: 'light', label: 'Light' },
  { key: 'dark', label: 'Dark' },
];

export default function ProfileScreen() {
  const t = useTheme();
  const router = useRouter();
  const auth = useAuth();
  const [totals, setTotals] = useState<LifetimeTotals>({
    count: 0,
    distanceMeters: 0,
    movingSeconds: 0,
    elevationGain: 0,
  });
  const [activities, setActivities] = useState<Activity[]>([]);
  const [unsynced, setUnsynced] = useState(0);

  const refresh = useCallback(() => {
    let active = true;
    lifetimeTotals().then((v) => active && setTotals(v));
    listActivities().then((v) => active && setActivities(v));
    getDirtyRows().then((rows) => active && setUnsynced(rows.filter((r) => !r.deleted).length));
    return () => {
      active = false;
    };
  }, []);

  const records = useMemo(() => computeRecords(activities), [activities]);
  const { mode, setMode } = useThemeMode();

  useFocusEffect(refresh);
  // Totals may change after a pull completes.
  useEffect(refresh, [auth.lastSync, refresh]);

  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const initials = auth.user
    ? auth.displayName[0]?.toUpperCase() ?? 'A'
    : 'You';

  const saveName = async () => {
    await auth.saveDisplayName(nameDraft);
    setEditingName(false);
  };

  return (
    <ScrollView
      style={{ backgroundColor: t.bg }}
      contentContainerStyle={{ padding: spacing.md, gap: spacing.md }}
    >
      <View style={[styles.hero, { backgroundColor: t.surface, borderColor: t.border }]}>
        <View style={[styles.avatar, { backgroundColor: t.accent }]}>
          <Text style={styles.avatarText}>{initials}</Text>
        </View>
        {auth.user && editingName ? (
          <View style={styles.nameEditRow}>
            <TextInput
              value={nameDraft}
              onChangeText={setNameDraft}
              autoFocus
              placeholder="Your name"
              placeholderTextColor={t.textMuted}
              style={[styles.nameInput, { color: t.text, borderColor: t.border, backgroundColor: t.surfaceAlt }]}
            />
            <Pressable onPress={saveName} style={[styles.nameSave, { backgroundColor: t.accent }]}>
              <Text style={{ color: t.accentText, fontWeight: '800' }}>Save</Text>
            </Pressable>
          </View>
        ) : (
          <Pressable
            onPress={() => {
              if (!auth.user) return;
              setNameDraft(auth.displayName);
              setEditingName(true);
            }}
            disabled={!auth.user}
            style={styles.nameRow}
          >
            <Text style={[styles.name, { color: t.text }]}>
              {auth.user ? auth.displayName : 'Guest'}
            </Text>
            {auth.user ? (
              <Ionicons name="pencil" size={15} color={t.textMuted} />
            ) : null}
          </Pressable>
        )}
        <Text style={[styles.sub, { color: t.textMuted }]}>
          {auth.user?.email ??
            `${totals.count} ${totals.count === 1 ? 'activity' : 'activities'} on this device`}
        </Text>
      </View>

      {/* Account / sync card */}
      <View style={[styles.card, { backgroundColor: t.surface, borderColor: t.border }]}>
        {auth.status === 'signedIn' ? (
          <>
            {auth.syncError ? (
              <View style={[styles.syncErrorRow, { backgroundColor: '#221210', borderColor: '#4A241C' }]}>
                <View style={{ flex: 1, paddingRight: spacing.sm }}>
                  <Text style={[styles.cardTitle, { color: '#FF6B4A' }]}>Cloud sync stopped</Text>
                  <Text style={[styles.cardSub, { color: t.textMuted, maxWidth: undefined }]}>
                    {unsynced > 0
                      ? `${unsynced} ${unsynced === 1 ? 'activity is' : 'activities are'} only on this phone. ${auth.syncError}`
                      : auth.syncError}
                  </Text>
                </View>
                <Pressable
                  onPress={auth.runSync}
                  disabled={auth.syncing}
                  style={[styles.syncBtn, { backgroundColor: t.accent }]}
                >
                  {auth.syncing ? (
                    <ActivityIndicator color={t.accentText} />
                  ) : (
                    <Text style={{ color: t.accentText, fontWeight: '800' }}>Retry</Text>
                  )}
                </Pressable>
              </View>
            ) : (
              <View style={styles.rowBetween}>
                <View>
                  <Text style={[styles.cardTitle, { color: t.text }]}>Cloud sync</Text>
                  <Text style={[styles.cardSub, { color: t.textMuted }]}>
                    {auth.syncing
                      ? 'Syncing…'
                      : auth.lastSync
                      ? `Synced · ${auth.lastSync.pushed} up, ${auth.lastSync.pulled} down`
                      : unsynced > 0
                      ? `${unsynced} to back up`
                      : 'Up to date'}
                  </Text>
                </View>
                <Pressable
                  onPress={auth.runSync}
                  disabled={auth.syncing}
                  style={[styles.syncBtn, { backgroundColor: t.surfaceAlt }]}
                >
                  {auth.syncing ? (
                    <ActivityIndicator color={t.accent} />
                  ) : (
                    <>
                      <Ionicons name="sync" size={16} color={t.accent} />
                      <Text style={{ color: t.accent, fontWeight: '700' }}>Sync</Text>
                    </>
                  )}
                </Pressable>
              </View>
            )}
            <Pressable
              onPress={() => router.push('/blocked')}
              style={[styles.linkRow, { borderTopColor: t.border }]}
            >
              <Ionicons name="person-remove-outline" size={18} color={t.textMuted} />
              <Text style={[styles.linkText, { color: t.text }]}>Blocked athletes</Text>
              <Ionicons name="chevron-forward" size={18} color={t.textMuted} />
            </Pressable>
            <Pressable onPress={auth.signOut} style={styles.signOut}>
              <Ionicons name="log-out-outline" size={18} color="#E5484D" />
              <Text style={{ color: '#E5484D', fontWeight: '700' }}>Sign out</Text>
            </Pressable>
          </>
        ) : (
          <>
            <Text style={[styles.cardTitle, { color: t.text }]}>
              {auth.configured ? 'Back up your activities' : 'Cloud sync (optional)'}
            </Text>
            <Text style={[styles.cardSub, { color: t.textMuted }]}>
              {auth.configured
                ? 'Sign in to sync your activities across devices. Your local activities come with you.'
                : 'Add Supabase keys to enable syncing across devices. Everything works offline until then.'}
            </Text>
            <Pressable
              onPress={() => router.push('/sign-in')}
              style={[styles.primary, { backgroundColor: t.accent }]}
            >
              <Text style={styles.primaryText}>
                {auth.configured ? 'Sign in / Sign up' : 'Learn how'}
              </Text>
            </Pressable>
          </>
        )}
      </View>

      {activities.length > 0 ? <TrainingChart activities={activities} /> : null}

      <Text style={[styles.section, { color: t.textMuted }]}>APPEARANCE</Text>
      <View style={[styles.appearance, { backgroundColor: t.surfaceAlt, borderColor: t.border }]}>
        {APPEARANCE.map((a) => {
          const active = a.key === mode;
          return (
            <Pressable
              key={a.key}
              onPress={() => setMode(a.key)}
              style={[styles.appearanceItem, active && { backgroundColor: t.accent }]}
            >
              <Text style={{ color: active ? t.accentText : t.textMuted, fontWeight: '800', fontSize: 14 }}>
                {a.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={[styles.section, { color: t.textMuted }]}>LIFETIME TOTALS</Text>
      <View style={styles.grid}>
        <TotalCard label="Distance" value={formatDistance(totals.distanceMeters)} />
        <TotalCard label="Moving time" value={formatDuration(totals.movingSeconds)} />
        <TotalCard label="Elevation" value={`${formatElevation(totals.elevationGain)} m`} />
        <TotalCard label="Activities" value={`${totals.count}`} />
      </View>

      {records.length > 0 ? (
        <>
          <Text style={[styles.section, { color: t.textMuted }]}>PERSONAL RECORDS</Text>
          <View style={[styles.card, { backgroundColor: t.surface, borderColor: t.border, gap: 0 }]}>
            {records.map((r, i) => (
              <View
                key={r.label}
                style={[
                  styles.prRow,
                  i > 0 ? { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.border } : null,
                ]}
              >
                <Ionicons name="trophy" size={16} color={t.accent} />
                <Text style={[styles.prLabel, { color: t.text }]}>{r.label}</Text>
                <Text style={[styles.prValue, { color: t.text }]}>{r.value}</Text>
                <Text style={[styles.prWhen, { color: t.textMuted }]}>{formatWhen(r.when)}</Text>
              </View>
            ))}
          </View>
        </>
      ) : (
        <View style={[styles.insight, { backgroundColor: t.surfaceAlt, borderColor: t.border }]}>
          <Ionicons name="trending-up" size={18} color={t.accent} />
          <Text style={[styles.insightText, { color: t.text }]}>
            Keep building the base. Your personal records will appear here as you log activities.
          </Text>
        </View>
      )}
    </ScrollView>
  );
}

function TotalCard({ label, value }: { label: string; value: string }) {
  const t = useTheme();
  return (
    <View style={[styles.total, { backgroundColor: t.surface, borderColor: t.border }]}>
      <Text style={[styles.totalValue, { color: t.text }]}>{value}</Text>
      <Text style={[styles.totalLabel, { color: t.textMuted }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    alignItems: 'center',
    padding: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    gap: 6,
    ...shadow.card,
  },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#fff', fontSize: 20, fontWeight: '900' },
  name: { fontSize: 22, fontWeight: '800' },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: spacing.sm },
  nameEditRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm, alignItems: 'center' },
  nameInput: {
    minWidth: 160,
    height: 44,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    fontSize: 16,
    fontWeight: '700',
  },
  nameSave: {
    height: 44,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sub: { fontSize: 14 },
  card: {
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    gap: spacing.md,
    ...shadow.card,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { fontSize: 16, fontWeight: '800' },
  cardSub: { fontSize: 13, marginTop: 2, maxWidth: 220 },
  syncBtn: {
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: spacing.md,
    height: 40,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 96,
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  linkText: { flex: 1, fontSize: 15, fontWeight: '700' },
  signOut: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: spacing.xs },
  primary: {
    height: 50,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryText: { color: '#fff', fontSize: 16, fontWeight: '800' },
  section: {
    fontFamily: mono,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
    marginTop: spacing.sm,
    marginLeft: 4,
  },
  syncErrorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.md,
    borderWidth: 1,
    padding: spacing.md,
  },
  appearance: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: radius.md,
    gap: 4,
    borderWidth: 1,
  },
  appearanceItem: { flex: 1, alignItems: 'center', paddingVertical: spacing.sm, borderRadius: radius.sm },
  prRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
  },
  prLabel: { flex: 1, fontSize: 15, fontWeight: '700' },
  prValue: { fontSize: 15, fontWeight: '800' },
  prWhen: { fontFamily: mono, fontSize: 10, minWidth: 66, textAlign: 'right' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  total: {
    flexGrow: 1,
    flexBasis: '46%',
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    ...shadow.card,
  },
  totalValue: { fontSize: 26, fontWeight: '800' },
  totalLabel: {
    fontFamily: mono,
    fontSize: 9,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: 3,
  },
  insight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    marginTop: spacing.sm,
  },
  insightText: { flex: 1, fontSize: 13, lineHeight: 19, fontWeight: '700' },
});
