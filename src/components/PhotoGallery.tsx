import React from 'react';
import { Image, ScrollView, StyleSheet, View } from 'react-native';
import { radius, spacing } from '@/theme';

/** Read-only horizontal strip of activity photos. Renders nothing when empty. */
export function PhotoGallery({ photos }: { photos?: string[] }) {
  if (!photos || photos.length === 0) return null;
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.content}
    >
      {photos.map((uri, i) => (
        <View key={`${uri}-${i}`} style={styles.frame}>
          <Image source={{ uri }} style={styles.img} resizeMode="cover" />
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: spacing.md, gap: spacing.sm },
  frame: {
    width: 280,
    height: 200,
    borderRadius: radius.md,
    overflow: 'hidden',
    backgroundColor: '#8882',
  },
  img: { width: '100%', height: '100%' },
});
