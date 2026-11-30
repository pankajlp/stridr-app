// Entry shim so a plain debug native build (which requests `index.bundle`)
// loads the same app as Expo Router's configured entry. The production entry
// remains "expo-router/entry" via package.json "main".
import 'expo-router/entry';
