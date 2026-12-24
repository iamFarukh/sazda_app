import { create } from 'zustand';
import type { SolarPalette } from './solarTheme';

// Only used for the temporary prayer-time preview on Home.
export const nightPaper = 0.67;

export const useSkyNight = create<{
  night: boolean;
  approximate: boolean;
  solar: SolarPalette | null;
}>(() => ({ night: false, approximate: true, solar: null }));
