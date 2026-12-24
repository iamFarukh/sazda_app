import { createContext, useContext, useMemo } from 'react';
import { useColorScheme } from 'react-native';
import { useThemeStore } from '../store/themeStore';
import { useIslamicContext } from '../hooks/useIslamicContext';
import { useSkyNight } from './skyNightStore';
import type { colors } from './colors';
import type { SolarPalette } from './solarTheme';

export type ResolvedScheme = 'light' | 'dark';
export type AppPalette = Record<keyof typeof colors, string>;
type Palette = {
  scheme: ResolvedScheme;
  colors: AppPalette;
  auto: boolean;
  solar?: SolarPalette;
};
export const ThemePaletteContext = createContext<Palette | null>(null);

// Only the root subscribes to native appearance, preferences and solar data.
// Keep the context value stable on system changes when Auto or fixed is active.
export function useResolvedPalette(): Palette {
  const preference = useThemeStore(s => s.preference);
  const system = useColorScheme();
  const auto = preference === 'auto';
  const sky = useSkyNight(s => (auto ? s : null));
  const config = useIslamicContext(s => s.config);
  const dark = auto
    ? sky?.night
    : preference === 'system'
    ? system === 'dark'
    : preference === 'dark';
  const scheme: ResolvedScheme = dark ? 'dark' : 'light';
  const solar = sky?.solar ?? undefined;
  const active =
    solar?.colors ?? (dark ? config.paletteDark : config.paletteLight);
  return useMemo(
    () => ({ scheme, colors: active, auto, solar }),
    [scheme, active, auto, solar],
  );
}

export function useThemePalette() {
  const value = useContext(ThemePaletteContext);
  if (!value) throw new Error('Theme palette requires AppProviders');
  return value;
}
