import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { FirestoreQuranPayload } from '../services/firebase/userDocument';
import { writeUserBookmark, deleteUserBookmark } from '../services/firebase/userDocument';
import type { MushafTheme } from '../services/mushaf/mushafTheme';
import type { QuranTranslation } from '../services/quranApi';
import { activeUserId } from '../services/accountScope';
import { zustandStorage } from '../services/storage';

export type QuranBookmark = {
  surahNumber: number;
  ayahNumber: number;
  createdAt: number;
};

export type RecentSurah = {
  surahNumber: number;
  lastReadAyah: number;
  updatedAt: number;
};

export type LastRead = {
  surahNumber: number;
  ayahNumber: number;
  updatedAt: number;
};

type QuranProgressState = {
  /** Last ayah the user was reading (drives “Continue reading”). */
  lastRead: LastRead | null;
  /** Recently opened surahs (most recent first). */
  recentSurahs: RecentSurah[];
  bookmarks: QuranBookmark[];
  /** Show the selected translation under Arabic in the reader. */
  showTranslation: boolean;
  /** Selected translation edition shared by the Surah and Mushaf readers. */
  translationLanguage: QuranTranslation;
  /** Surah list reader: Arabic + translation size multiplier (persisted locally). */
  surahReaderFontScale: number;
  /** Surah list reader: paper theme (light / sepia / dark). */
  surahReaderTheme: MushafTheme | null;
  /** Rough engagement metric: distinct ayah “visits” while reading (debounced in reader). */
  ayahsEngagedTotal: number;
  /** Last successful Firestore quran write or remote merge (for conflict ordering). */
  lastFirestoreWriteMs: number;
  _lastCountedAyahKey: string | null;
  setLastRead: (surahNumber: number, ayahNumber: number) => void;
  recordAyahEngagement: (surahNumber: number, ayahNumber: number) => void;
  setShowTranslation: (value: boolean) => void;
  setTranslationLanguage: (language: QuranTranslation) => void;
  setSurahReaderFontScale: (n: number) => void;
  setSurahReaderTheme: (t: MushafTheme | null) => void;
  addBookmark: (surahNumber: number, ayahNumber: number) => void;
  removeBookmark: (surahNumber: number, ayahNumber: number) => void;
  isBookmarked: (surahNumber: number, ayahNumber: number) => boolean;
  setHydratedBookmarks: (bookmarks: QuranBookmark[]) => void;
  applyRemoteQuran: (remote: FirestoreQuranPayload) => void;
  markCloudPushed: (atMs: number) => void;
};


const MAX_RECENT = 10;

export const useQuranProgressStore = create<QuranProgressState>()(
  persist(
    (set, get) => ({
      lastRead: null,
      recentSurahs: [],
      bookmarks: [],
      showTranslation: true,
      translationLanguage: 'en',
      surahReaderFontScale: 1,
      surahReaderTheme: null,
      ayahsEngagedTotal: 0,
      lastFirestoreWriteMs: 0,
      _lastCountedAyahKey: null,

      setLastRead: (surahNumber, ayahNumber) =>
        set(state => {
          const updatedAt = Date.now();
          return {
            lastRead: { surahNumber, ayahNumber, updatedAt },
            recentSurahs: [
              { surahNumber, lastReadAyah: ayahNumber, updatedAt },
              ...state.recentSurahs.filter(r => r.surahNumber !== surahNumber),
            ].slice(0, MAX_RECENT),
          };
        }),

      recordAyahEngagement: (surahNumber, ayahNumber) => {
        const key = `${surahNumber}:${ayahNumber}`;
        set(s => {
          if (s._lastCountedAyahKey === key) return s;
          return {
            _lastCountedAyahKey: key,
            ayahsEngagedTotal: s.ayahsEngagedTotal + 1,
          };
        });
      },

      setShowTranslation: value => set({ showTranslation: value }),

      setTranslationLanguage: language => set({ translationLanguage: language }),

      setSurahReaderFontScale: n =>
        set({ surahReaderFontScale: Math.min(1.6, Math.max(0.85, n)) }),

      setSurahReaderTheme: t => set({ surahReaderTheme: t }),

      applyRemoteQuran: remote =>
        set(s => {
          if (!remote.updatedAtMs || remote.updatedAtMs <= s.lastFirestoreWriteMs) return s;

          // Merge lastRead (timestamp based)
          const localLastRead = s.lastRead;
          const remoteLastRead = remote.lastRead;
          let nextLastRead = localLastRead;
          if (
            remoteLastRead &&
            (!localLastRead || remoteLastRead.updatedAt > localLastRead.updatedAt)
          ) {
            nextLastRead = remoteLastRead;
          }

          // Merge recentSurahs (timestamp based by surahNumber)
          const mergedRecentsMap = new Map<number, RecentSurah>();
          s.recentSurahs.forEach(r => mergedRecentsMap.set(r.surahNumber, r));
          
          if (Array.isArray(remote.recentSurahs)) {
            remote.recentSurahs.forEach(r => {
              const existing = mergedRecentsMap.get(r.surahNumber);
              if (!existing || r.updatedAt > existing.updatedAt) {
                mergedRecentsMap.set(r.surahNumber, r);
              }
            });
          }

          const nextRecentSurahs = Array.from(mergedRecentsMap.values())
            .sort((a, b) => b.updatedAt - a.updatedAt)
            .slice(0, MAX_RECENT);

          // NOTE: Bookmarks are no longer merged here because they live in a subcollection.
          // The application will hydrate bookmarks via a separate remote call and we can merge them independently.

          return {
            lastRead: nextLastRead,
            recentSurahs: nextRecentSurahs,
            showTranslation: remote.showTranslation ?? s.showTranslation,
            ayahsEngagedTotal: Math.max(s.ayahsEngagedTotal, remote.ayahsEngagedTotal || 0),
            lastFirestoreWriteMs: remote.updatedAtMs,
          };
        }),

      markCloudPushed: atMs => set({ lastFirestoreWriteMs: atMs }),

      addBookmark: (surahNumber, ayahNumber) => {
        const uid = activeUserId();
        const b: QuranBookmark = { surahNumber, ayahNumber, createdAt: Date.now() };
        if (uid) {
          writeUserBookmark(uid, b).catch(() => {});
        }
        set(state => {
          if (state.bookmarks.some(x => x.surahNumber === surahNumber && x.ayahNumber === ayahNumber)) {
            return state;
          }
          return {
            bookmarks: [...state.bookmarks, b].sort((x, y) => y.createdAt - x.createdAt),
          };
        });
      },

      removeBookmark: (surahNumber, ayahNumber) => {
        const uid = activeUserId();
        if (uid) {
          deleteUserBookmark(uid, surahNumber, ayahNumber).catch(() => {});
        }
        set(state => ({
          bookmarks: state.bookmarks.filter(
            x => !(x.surahNumber === surahNumber && x.ayahNumber === ayahNumber),
          ),
        }));
      },

      setHydratedBookmarks: bookmarks => set({ bookmarks }),

      isBookmarked: (surahNumber, ayahNumber) =>
        get().bookmarks.some(b => b.surahNumber === surahNumber && b.ayahNumber === ayahNumber),
    }),
    {
      name: 'sazda-quran-progress',
      storage: zustandStorage,
      partialize: s => ({
        lastRead: s.lastRead,
        recentSurahs: s.recentSurahs,
        bookmarks: s.bookmarks,
        showTranslation: s.showTranslation,
        translationLanguage: s.translationLanguage,
        ayahsEngagedTotal: s.ayahsEngagedTotal,
        lastFirestoreWriteMs: s.lastFirestoreWriteMs,
        surahReaderFontScale: s.surahReaderFontScale,
        surahReaderTheme: s.surahReaderTheme,
      }),
    },
  ),
);
