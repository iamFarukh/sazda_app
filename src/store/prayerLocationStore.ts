import { useMemo } from 'react';
import {
  automatic,
  resolveCalculation,
  type PrayerPreferences,
} from '../features/prayerCalc/regional';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { zustandStorage } from '../services/storage';

export type SavedPrayerLocation = {
  latitude: number;
  longitude: number;
  city: string;
  updatedAt: number;
  approximate?: boolean;
  countryCode?: string;
  timezoneId?: string;
};

type State = {
  preferences: PrayerPreferences;
  setPreferences: (preferences: PrayerPreferences) => void;
  saved: SavedPrayerLocation | null;
  status: 'idle' | 'requesting' | 'ready' | 'denied' | 'blocked' | 'error';
  locationError: string | null;
  setSaved: (v: SavedPrayerLocation) => void;
  clear: () => void;
};

export const usePrayerLocationStore = create<State>()(
  persist(
    set => ({
      preferences: automatic,
      setPreferences: preferences => set({ preferences }),
      saved: null,
      status: 'idle',
      locationError: null,
      setSaved: v => set({ saved: v }),
      clear: () => set({ saved: null, status: 'idle', locationError: null }),
    }),
    {
      name: 'sazda-prayer-location',
      storage: zustandStorage,
      partialize: s => ({ saved: s.saved, preferences: s.preferences }),
    },
  ),
);

export function getPrayerCalculation() {
  const { preferences, saved } = usePrayerLocationStore.getState();
  return resolveCalculation(preferences, saved?.countryCode);
}

export function usePrayerCalculation() {
  const preferences = usePrayerLocationStore(s => s.preferences);
  const saved = usePrayerLocationStore(s => s.saved);
  return useMemo(
    () => resolveCalculation(preferences, saved?.countryCode),
    [preferences, saved],
  );
}
