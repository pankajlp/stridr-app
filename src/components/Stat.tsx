import React from 'react';
import { StyleSheet, Text, View, ViewStyle } from 'react-native';
import { useTheme } from '@/useTheme';

type Props = {
  label: string;
  value: string;
  unit?: string;
  /** Emphasize as the hero metric. */
  big?: boolean;
  style?: ViewStyle;
};

/** A single labelled metric, used across record / detail / profile. */
export function Stat({ label, value, unit, big, style }: Props) {
  const t = useTheme();
  return (
    <View style={[styles.wrap, style]}>
      <View style={styles.valueRow}>
        <Text
          style={[
            big ? styles.valueBig : styles.value,
            { color: t.text },
          ]}
          numberOfLines={1}
          adjustsFontSizeToFit
        >
          {value}
        </Text>
        {unit ? (
          <Text style={[styles.unit, { color: t.textMuted }]}>{unit}</Text>
        ) : null}
      </View>
      <Text style={[styles.label, { color: t.textMuted }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'flex-start' },
  valueRow: { flexDirection: 'row', alignItems: 'baseline' },
  value: { fontSize: 30, fontWeight: '800', letterSpacing: 0 },
  valueBig: { fontSize: 62, fontWeight: '900', letterSpacing: 0 },
  unit: { fontSize: 15, fontWeight: '600', marginLeft: 4 },
  label: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0,
    marginTop: 2,
  },
});
