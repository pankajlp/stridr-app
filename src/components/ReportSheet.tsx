import React, { useState } from 'react';
import { Alert, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/useTheme';
import { radius, spacing } from '@/theme';
import { REPORT_REASONS, ReportTarget, reportContent } from '@/lib/safety';

/**
 * Bottom-sheet reason picker for reporting content. Rendered by
 * {@link useReportSheet}, which owns the open/submit state so any screen can
 * drop in reporting with two lines.
 */
function ReportSheet({
  visible,
  targetLabel,
  onClose,
  onSubmit,
}: {
  visible: boolean;
  targetLabel: string;
  onClose: () => void;
  onSubmit: (reason: string) => void;
}) {
  const t = useTheme();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          style={[styles.sheet, { backgroundColor: t.surface, borderColor: t.border }]}
          onPress={() => {}}
        >
          <View style={[styles.grabber, { backgroundColor: t.border }]} />
          <Text style={[styles.title, { color: t.text }]}>Report {targetLabel}</Text>
          <Text style={[styles.sub, { color: t.textMuted }]}>
            Why are you reporting this? Your report is anonymous.
          </Text>
          {REPORT_REASONS.map((reason) => (
            <Pressable
              key={reason}
              onPress={() => onSubmit(reason)}
              style={[styles.reason, { borderColor: t.border }]}
            >
              <Text style={[styles.reasonText, { color: t.text }]}>{reason}</Text>
              <Ionicons name="chevron-forward" size={18} color={t.textMuted} />
            </Pressable>
          ))}
          <Pressable onPress={onClose} style={styles.cancel}>
            <Text style={[styles.cancelText, { color: t.textMuted }]}>Cancel</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

/**
 * Reporting for a screen: returns the sheet element to render once, and an
 * `openReport(target)` callback to invoke from an action menu. Submitting files
 * the report and shows a thank-you.
 */
export function useReportSheet(myId: string | undefined) {
  const [target, setTarget] = useState<ReportTarget | null>(null);

  const onSubmit = async (reason: string) => {
    const tg = target;
    setTarget(null);
    if (tg && myId) {
      try {
        await reportContent(myId, tg, reason);
      } catch {
        // Non-fatal — don't block the user on a failed report write.
      }
    }
    Alert.alert('Thanks for reporting', 'Our team will review this content.');
  };

  const reportSheet = (
    <ReportSheet
      visible={!!target}
      targetLabel={target?.label ?? ''}
      onClose={() => setTarget(null)}
      onSubmit={onSubmit}
    />
  );

  return { openReport: (tg: ReportTarget) => setTarget(tg), reportSheet };
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: '#0008', justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.lg,
    paddingBottom: spacing.xl,
    gap: spacing.sm,
  },
  grabber: {
    width: 40,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: spacing.sm,
  },
  title: { fontSize: 20, fontWeight: '800' },
  sub: { fontSize: 14, lineHeight: 20, marginBottom: spacing.sm },
  reason: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 52,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  reasonText: { fontSize: 15, fontWeight: '600' },
  cancel: { alignItems: 'center', paddingVertical: spacing.md, marginTop: spacing.xs },
  cancelText: { fontSize: 16, fontWeight: '700' },
});
