import React, { useMemo } from 'react';
import { View, ViewStyle } from 'react-native';
import Svg, { Polyline } from 'react-native-svg';
import { palette } from '@/theme';

type LatLng = { lat: number; lng: number };

type Props = {
  path: LatLng[];
  width: number;
  height: number;
  color?: string;
  style?: ViewStyle;
};

/**
 * Lightweight route preview: normalizes lat/lng into the box and draws a
 * single polyline. Far cheaper than a map WebView for list thumbnails.
 */
export function MiniRoute({ path, width, height, color = palette.orange, style }: Props) {
  const points = useMemo(() => {
    if (path.length < 2) return '';
    let minLat = Infinity, maxLat = -Infinity, minLng = Infinity, maxLng = -Infinity;
    for (const p of path) {
      minLat = Math.min(minLat, p.lat);
      maxLat = Math.max(maxLat, p.lat);
      minLng = Math.min(minLng, p.lng);
      maxLng = Math.max(maxLng, p.lng);
    }
    const pad = 8;
    const w = width - pad * 2;
    const h = height - pad * 2;
    const spanLat = maxLat - minLat || 1e-6;
    const spanLng = maxLng - minLng || 1e-6;
    // Preserve aspect ratio so routes don't look stretched.
    const scale = Math.min(w / spanLng, h / spanLat);
    const offsetX = pad + (w - spanLng * scale) / 2;
    const offsetY = pad + (h - spanLat * scale) / 2;
    return path
      .map((p) => {
        const x = offsetX + (p.lng - minLng) * scale;
        // Invert Y: latitude grows north (up), screen Y grows down.
        const y = offsetY + (maxLat - p.lat) * scale;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }, [path, width, height]);

  return (
    <View style={[{ width, height }, style]}>
      <Svg width={width} height={height}>
        {points ? (
          <Polyline
            points={points}
            fill="none"
            stroke={color}
            strokeWidth={3}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        ) : null}
      </Svg>
    </View>
  );
}
