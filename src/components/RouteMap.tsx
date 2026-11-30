import React, { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';
import { WebView } from 'react-native-webview';
import { palette } from '@/theme';

type LatLng = { lat: number; lng: number };

type Props = {
  path: LatLng[];
  /** Keep the map centered on the newest point (recording mode). */
  follow?: boolean;
  /** Fit the whole route in view once (detail mode). */
  fit?: boolean;
  /** Show green start / checkered end markers. */
  endpoints?: boolean;
  style?: ViewStyle;
};

// Self-contained Leaflet page. Tiles come from OpenStreetMap (no API key).
// RN talks to it by calling window.updateRoute(...) via injectJavaScript.
const HTML = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    html, body, #map { height: 100%; margin: 0; padding: 0; background: #050505; }
    .leaflet-control-attribution { font-size: 9px; background: rgba(5,5,5,.7); color: #9EA2A8; }
    .leaflet-control-attribution a { color: #D6D8DC; }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    var map = L.map('map', { zoomControl: false, attributionControl: true })
      .setView([37.7749, -122.4194], 15);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors'
    }).addTo(map);

    var line = L.polyline([], { color: '${palette.orange}', weight: 6, opacity: 0.95 }).addTo(map);
    var here = null, startMarker = null, endMarker = null;
    var didInitialFit = false;

    function dot(color) {
      return L.divIcon({
        className: '',
        html: '<div style="width:16px;height:16px;border-radius:50%;background:' + color +
              ';border:3px solid #050505;box-shadow:0 0 0 2px rgba(255,255,255,.45)"></div>',
        iconSize: [16, 16], iconAnchor: [8, 8]
      });
    }

    window.updateRoute = function (coords, opts) {
      opts = opts || {};
      line.setLatLngs(coords);
      if (coords.length > 0) {
        var last = coords[coords.length - 1];
        if (!here) { here = L.marker(last, { icon: dot('${palette.orange}') }).addTo(map); }
        else { here.setLatLng(last); }
        if (opts.follow) { map.setView(last, Math.max(map.getZoom(), 16), { animate: true }); }
        if (opts.endpoints) {
          if (!startMarker) startMarker = L.marker(coords[0], { icon: dot('${palette.green}') }).addTo(map);
          else startMarker.setLatLng(coords[0]);
          if (here) here.setIcon(dot('#141416'));
        }
        if (opts.fit && !didInitialFit && coords.length > 1) {
          map.fitBounds(line.getBounds(), { padding: [30, 30] });
          didInitialFit = true;
        } else if (opts.fit && coords.length === 1) {
          map.setView(coords[0], 16);
        }
      }
      return true;
    };
    // Signal readiness so RN can push the first payload.
    window.ReactNativeWebView && window.ReactNativeWebView.postMessage('ready');
  </script>
</body>
</html>`;

export function RouteMap({ path, follow, fit, endpoints, style }: Props) {
  const ref = useRef<WebView>(null);
  const [ready, setReady] = useState(false);

  const payload = useMemo(
    () => JSON.stringify(path.map((p) => [p.lat, p.lng])),
    [path]
  );

  useEffect(() => {
    if (!ready) return;
    const opts = JSON.stringify({ follow: !!follow, fit: !!fit, endpoints: !!endpoints });
    ref.current?.injectJavaScript(`window.updateRoute(${payload}, ${opts}); true;`);
  }, [ready, payload, follow, fit, endpoints]);

  return (
    <View style={[styles.wrap, style]}>
      <WebView
        ref={ref}
        originWhitelist={['*']}
        source={{ html: HTML }}
        style={styles.web}
        onMessage={(e) => {
          if (e.nativeEvent.data === 'ready') setReady(true);
        }}
        scrollEnabled={false}
        overScrollMode="never"
        javaScriptEnabled
        domStorageEnabled
        androidLayerType="hardware"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { overflow: 'hidden', backgroundColor: '#050505' },
  web: { flex: 1, backgroundColor: 'transparent' },
});
