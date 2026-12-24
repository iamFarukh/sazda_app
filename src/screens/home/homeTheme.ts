import { createContext, useContext } from 'react';
import { create } from 'zustand';
import { useThemePalette } from '../../theme/useThemePalette';
import { nightPaper } from '../../theme/skyNightStore';

const light = {
  paper: '#FBF8F0',
  surface: '#FFFFFF',
  ink: '#103E35',
  muted: '#596D67',
  line: '#E6EBE5',
  accent: '#076551',
  soft: '#E0F2E9',
  gold: '#956622',
  ivory: '#FCF0D8',
  bell: '#52736B',
};
const dark = {
  paper: '#07110F',
  surface: '#101F1C',
  ink: '#EEFAF2',
  muted: '#ADC3BA',
  line: '#253732',
  accent: '#98E0C4',
  soft: '#1A4237',
  gold: '#F5CE82',
  ivory: '#302919',
  bell: '#A9CFC0',
};
// A held prayer previews a different time on Home and its dock only.
const HomePaper = createContext<typeof light | null>(null);
export const HomePaperProvider = HomePaper.Provider;
export const useHomeDock = create<{ night: boolean | null; quiet: boolean }>(
  () => ({
    night: null,
    quiet: false,
  }),
);
export function homePaper(darkMode: boolean, night: number) {
  if (darkMode || night >= nightPaper) return dark;
  if (night > 0.18) return { ...light, paper: '#FFF2E5', soft: '#F7E6D0' };
  return light;
}
export function useHomeTheme() {
  const { scheme, solar } = useThemePalette();
  const home = useContext(HomePaper);
  return home ?? solar?.home ?? (scheme === 'dark' ? dark : light);
}

// Continuation of the login scene, independent of the reading surface's theme.
export const sanctuary = {
  paper: '#052629',
  ink: '#FFF9EA',
  muted: '#B4CDC8',
  line: '#B1D6C52E',
  accent: '#FFDA96',
  soft: '#FFDB9917',
  surface: '#103638',
};
