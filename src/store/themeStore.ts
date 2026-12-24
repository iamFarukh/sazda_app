import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { zustandStorage } from '../services/storage';

// Auto is light by day and dark after sunset, matching Home's sky.
export type ThemePreference = 'auto' | 'light' | 'dark' | 'system';

type ThemeState = {
  preference: ThemePreference;
  setPreference: (p: ThemePreference) => void;
};

export const useThemeStore = create<ThemeState>()(
  persist(
    set => ({
      preference: 'auto',
      setPreference: p => set({ preference: p }),
    }),
    {
      name: 'sazda-theme',
      storage: zustandStorage,
      version: 1,
      // Light was the default before Auto existed.
      migrate: persisted => {
        const state = persisted as Partial<ThemeState> | undefined;
        return {
          ...state,
          preference:
            !state?.preference || state.preference === 'light'
              ? 'auto'
              : state.preference,
        } as ThemeState;
      },
    },
  ),
);
