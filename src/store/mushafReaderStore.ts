import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { zustandStorage } from '../services/storage';
import type { MushafTheme } from '../services/mushaf/mushafTheme';

export type { MushafTheme } from '../services/mushaf/mushafTheme';

export type MushafBookmark = {
  page: number;
  surah: number;
  ayah: number;
  createdAt: number;
};


type State = {
  lastReadPage: number;
  lastPageAt: number;
  fontScale: number;
  theme: MushafTheme | null;
  showTranslation: boolean;
  bookmarks: MushafBookmark[];
  setLastReadPage: (p: number) => void;
  setFontScale: (n: number) => void;
  setTheme: (t: MushafTheme | null) => void;
  setShowTranslation: (v: boolean) => void;
  addBookmark: (b: Omit<MushafBookmark, 'createdAt'>) => void;
  removeBookmark: (page: number, surah: number, ayah: number) => void;
  clearBookmarks: () => void;
};

export const useMushafReaderStore = create<State>()(
  persist(
    set => ({
      lastReadPage: 1,
      lastPageAt: 0,
      fontScale: 1,
      theme: null,
      showTranslation: false,
      bookmarks: [],

      setLastReadPage: p =>
        set({
          lastReadPage: Math.max(1, Math.min(604, Math.round(p))),
          lastPageAt: Date.now(),
        }),

      setFontScale: n => set({ fontScale: Math.min(1.6, Math.max(0.85, n)) }),

      setTheme: t => set({ theme: t }),

      setShowTranslation: v => set({ showTranslation: v }),

      addBookmark: ({ page, surah, ayah }) =>
        set(s => {
          const next = s.bookmarks.filter(
            b => !(b.page === page && b.surah === surah && b.ayah === ayah),
          );
          next.unshift({ page, surah, ayah, createdAt: Date.now() });
          return { bookmarks: next.slice(0, 40) };
        }),

      removeBookmark: (page, surah, ayah) =>
        set(s => ({
          bookmarks: s.bookmarks.filter(
            b => !(b.page === page && b.surah === surah && b.ayah === ayah),
          ),
        })),

      clearBookmarks: () => set({ bookmarks: [] }),
    }),
    {
      name: 'mushaf-reader-v1',
      storage: zustandStorage,
    },
  ),
);
