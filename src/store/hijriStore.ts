import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { zustandStorage } from '../services/storage';
import type { HijriOffset } from '../utils/hijriCalendar';

type HijriState = {
  offset: HijriOffset;
  setOffset: (offset: HijriOffset) => void;
};

export const useHijriStore = create<HijriState>()(
  persist(
    set => ({
      offset: 0,
      setOffset: offset => set({ offset }),
    }),
    { name: 'sazda-hijri', storage: zustandStorage, version: 1 },
  ),
);
