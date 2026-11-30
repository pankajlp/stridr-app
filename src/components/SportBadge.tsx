import React from 'react';
import { View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { sportGlyph, SportType } from '@/types';
import { palette } from '@/theme';

type Props = {
  sport: SportType;
  size?: number;
  /** Circle background; defaults to the accent orange. */
  bg?: string;
  /** Glyph color; defaults to white. */
  color?: string;
};

/** A sport's icon inside a filled circle — used on feed cards and headers. */
export function SportBadge({ sport, size = 44, bg = palette.orange, color = '#fff' }: Props) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: bg,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <MaterialCommunityIcons
        name={sportGlyph(sport) as keyof typeof MaterialCommunityIcons.glyphMap}
        size={Math.round(size * 0.56)}
        color={color}
      />
    </View>
  );
}
