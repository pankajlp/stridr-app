import { useThemeMode } from './themeMode';
import { Theme } from './theme';

/** Resolves the active color scheme (System / Light / Dark) into a theme. */
export function useTheme(): Theme {
  return useThemeMode().theme;
}
