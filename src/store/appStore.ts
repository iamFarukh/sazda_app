import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { zustandStorage } from '../services/storage';

type AppState = {
  hasSeenOnboarding: boolean;
  replayingOnboarding: boolean;
  onboardingExit: 'finish' | 'skip' | null;
  beginOnboardingExit: (kind: 'finish' | 'skip') => void;
  showSplash: boolean;
  hideSplash: () => void;
  completeOnboarding: () => void;
  replayOnboarding: () => void;
};

export const selectShowOnboarding = (s: AppState) =>
  !s.hasSeenOnboarding || s.replayingOnboarding;

export const useAppStore = create<AppState>()(
  persist(
    set => ({
      hasSeenOnboarding: false,
      // Replay is transient. Closing the app mid-tour preserves the original launch state.
      replayingOnboarding: false,
      onboardingExit: null,
      beginOnboardingExit: kind => set({ onboardingExit: kind }),
      showSplash: true,
      hideSplash: () => set({ showSplash: false }),
      completeOnboarding: () =>
        set({
          hasSeenOnboarding: true,
          replayingOnboarding: false,
          onboardingExit: null,
        }),
      replayOnboarding: () =>
        set({ replayingOnboarding: true, showSplash: true }),
    }),
    {
      name: 'sazda-app',
      storage: zustandStorage,
      partialize: s => ({ hasSeenOnboarding: s.hasSeenOnboarding }),
    },
  ),
);
