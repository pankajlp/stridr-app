import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/useTheme';
import { radius, spacing } from '@/theme';

type Props = {
  count: number;
  active: boolean;
  onToggle: () => void;
  disabled?: boolean;
};

/** Give / remove kudos. Filled accent pill when the current user has kudoed. */
export function KudosButton({ count, active, onToggle, disabled }: Props) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onToggle}
      disabled={disabled}
      hitSlop={8}
      style={[
        styles.btn,
        {
          backgroundColor: active ? t.accent : t.surfaceAlt,
          borderColor: active ? t.accent : t.border,
        },
      ]}
    >
      <Ionicons
        name={active ? 'thumbs-up' : 'thumbs-up-outline'}
        size={17}
        color={active ? t.accentText : t.textMuted}
      />
      <Text
        style={[
          styles.count,
          { color: active ? t.accentText : t.textMuted },
        ]}
      >
        {count}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    height: 38,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  icon: { fontSize: 16 },
  count: { fontSize: 15, fontWeight: '700', minWidth: 12 },
});
