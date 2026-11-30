import React, { createContext, useContext, useEffect, useState } from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { dark, light, Theme } from '@/theme';

export type ThemeMode = 'system' | 'light' | 'dark';
const STORAGE_KEY = 'stridr.themeMode';

type ThemeModeValue = {
  mode: ThemeMode;
  setMode: (m: ThemeMode) => void;
  theme: Theme;
  isDark: boolean;
};

const ThemeModeContext = createContext<ThemeModeValue | null>(null);

/**
 * Holds the user's appearance preference (System / Light / Dark), persisted to
 * AsyncStorage. "System" follows the OS via useColorScheme (which needs
 * app.json userInterfaceStyle "automatic" + a native build to report light);
 * explicit Light/Dark work immediately regardless.
 */
export function ThemeModeProvider({ children }: { children: React.ReactNode }) {
  const system = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>('system');

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((v) => {
        if (v === 'light' || v === 'dark' || v === 'system') setModeState(v);
      })
      .catch(() => {});
  }, []);

  const setMode = (m: ThemeMode) => {
    setModeState(m);
    AsyncStorage.setItem(STORAGE_KEY, m).catch(() => {});
  };

  const resolved = mode === 'system' ? system ?? 'dark' : mode;
  const isDark = resolved !== 'light';

  return (
    <ThemeModeContext.Provider
      value={{ mode, setMode, theme: isDark ? dark : light, isDark }}
    >
      {children}
    </ThemeModeContext.Provider>
  );
}

export function useThemeMode(): ThemeModeValue {
  const ctx = useContext(ThemeModeContext);
  // Fallback keeps useTheme() working if a screen renders outside the provider.
  if (!ctx) return { mode: 'dark', setMode: () => {}, theme: dark, isDark: true };
  return ctx;
}
