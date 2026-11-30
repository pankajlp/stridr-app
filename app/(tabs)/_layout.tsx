import { Tabs, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { ColorValue, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/useTheme';
import { spacing } from '@/theme';

type IoniconName = keyof typeof Ionicons.glyphMap;

function icon(focused: string, unfocused: string) {
  return ({ color, focused: f, size }: { color: ColorValue; focused: boolean; size: number }) => (
    <Ionicons
      name={(f ? focused : unfocused) as IoniconName}
      size={size ?? 24}
      color={color}
    />
  );
}

export default function TabsLayout() {
  const t = useTheme();
  const insets = useSafeAreaInsets();

  // Feed header icons: search athletes + notifications.
  const feedHeaderRight = () => (
    <View style={{ flexDirection: 'row', gap: spacing.md, paddingRight: spacing.md }}>
      <Pressable onPress={() => router.push('/athletes')} hitSlop={8}>
        <Ionicons name="search" size={22} color={t.text} />
      </Pressable>
      <Pressable onPress={() => router.push('/notifications')} hitSlop={8}>
        <Ionicons name="notifications-outline" size={22} color={t.text} />
      </Pressable>
    </View>
  );

  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: t.bg },
        headerTitleStyle: { color: t.text, fontWeight: '900', fontSize: 22 },
        headerShadowVisible: false,
        tabBarActiveTintColor: t.accent,
        tabBarInactiveTintColor: t.tabInactive,
        tabBarStyle: {
          backgroundColor: t.bg,
          borderTopColor: t.border,
          // 64px of content + the device's bottom inset, so labels clear the
          // gesture bar instead of being clipped by it.
          height: 64 + insets.bottom,
          paddingTop: 8,
          paddingBottom: insets.bottom + 8,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '800' },
        tabBarItemStyle: { paddingTop: 2 },
      }}
    >
      <Tabs.Screen
        name="history"
        options={{
          title: 'Feed',
          headerTitle: 'Stridr',
          headerRight: feedHeaderRight,
          tabBarIcon: icon('home', 'home-outline'),
        }}
      />
      <Tabs.Screen
        name="index"
        options={{
          title: 'Record',
          headerShown: false,
          tabBarIcon: icon('stopwatch', 'stopwatch-outline'),
        }}
      />
      <Tabs.Screen
        name="explore"
        options={{
          title: 'Explore',
          headerTitle: 'Explore',
          tabBarIcon: icon('compass', 'compass-outline'),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'You',
          headerTitle: 'Profile',
          tabBarIcon: icon('person-circle', 'person-circle-outline'),
        }}
      />
    </Tabs>
  );
}
