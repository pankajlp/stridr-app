import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useTheme } from '@/useTheme';
import { ThemeModeProvider, useThemeMode } from '@/themeMode';
import { AuthProvider } from '@/auth/AuthContext';
// Registers the background location task (TaskManager.defineTask) at startup.
import '@/tracking/backgroundTask';

export default function RootLayout() {
  return (
    <ThemeModeProvider>
      <AuthProvider>
        <RootNavigator />
      </AuthProvider>
    </ThemeModeProvider>
  );
}

function RootNavigator() {
  const t = useTheme();
  const { isDark } = useThemeMode();
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: t.surface },
            headerTitleStyle: { color: t.text, fontWeight: '900' },
            headerTintColor: t.accent,
            headerShadowVisible: false,
            contentStyle: { backgroundColor: t.bg },
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen
            name="activity/[id]"
            options={{ title: 'Activity', presentation: 'card' }}
          />
          <Stack.Screen
            name="sign-in"
            options={{ title: 'Account', presentation: 'modal' }}
          />
          <Stack.Screen name="athletes" options={{ title: 'Find athletes' }} />
          <Stack.Screen name="blocked" options={{ title: 'Blocked athletes' }} />
          <Stack.Screen name="notifications" options={{ title: 'Notifications' }} />
          <Stack.Screen name="segment/[id]" options={{ title: 'Leaderboard' }} />
          <Stack.Screen name="segment/create" options={{ title: 'Create segment' }} />
          <Stack.Screen name="challenge/[id]" options={{ title: 'Challenge' }} />
          <Stack.Screen name="challenge/create" options={{ title: 'New challenge' }} />
          <Stack.Screen name="club/[id]" options={{ title: 'Club' }} />
          <Stack.Screen name="club/create" options={{ title: 'New club' }} />
          <Stack.Screen name="summary/[id]" options={{ headerShown: false, presentation: 'card' }} />
        </Stack>
      </>
    </GestureHandlerRootView>
  );
}
