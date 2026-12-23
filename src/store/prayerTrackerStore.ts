import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import dayjs from 'dayjs';
import { zustandStorage } from '../services/storage';
import { schedulePrayerCloudSync } from '../services/firebase/prayerTrackerCloudSync';

/** Five fard prayers tracked daily (Sunrise/Sunset excluded). */
export const FIVE_DAILY_PRAYERS = [
  'Fajr',
  'Dhuhr',
  'Asr',
  'Maghrib',
  'Isha',
] as const;
export type FiveDailyPrayer = (typeof FIVE_DAILY_PRAYERS)[number];

export type PrayerMark = 'prayed' | 'missed';

/** Per-day log: unset = not marked yet */
export type DayPrayerLog = Partial<Record<FiveDailyPrayer, PrayerMark>>;

export type PrayerEdit = {
  reset?: boolean;
  marks: Partial<Record<FiveDailyPrayer, PrayerMark | 'clear'>>;
};

type PrayerTrackerState = {
  pending: Record<string, PrayerEdit>;
  acknowledge: (day: string, edit: PrayerEdit) => void;
  /** Local calendar date `YYYY-MM-DD` → marks */
  byDay: Record<string, DayPrayerLog>;
  markPrayer: (
    dateKey: string,
    prayer: FiveDailyPrayer,
    status: PrayerMark | 'clear',
  ) => void;
  resetDay: (dateKey: string) => void;
  mergeFromRemote: (remoteByDay: Record<string, DayPrayerLog>) => void;
  pruneOldEntries: () => void;
};

export const usePrayerTrackerStore = create<PrayerTrackerState>()(
  persist(
    set => ({
      byDay: {},
      pending: {},
      acknowledge: (day, edit) =>
        set(state => {
          if (state.pending[day] !== edit) return state;
          const pending = { ...state.pending };
          delete pending[day];
          return { pending };
        }),

      markPrayer: (dateKey, prayer, status) => {
        set(state => {
          const next = { ...state.byDay };
          const prev = next[dateKey] ? { ...next[dateKey] } : {};
          if (status === 'clear') {
            delete prev[prayer];
          } else {
            prev[prayer] = status;
          }
          if (Object.keys(prev).length === 0) {
            delete next[dateKey];
          } else {
            next[dateKey] = prev;
          }
          const edit = state.pending[dateKey];
          const marks = { ...edit?.marks, [prayer]: status };
          return {
            byDay: next,
            pending: { ...state.pending, [dateKey]: { ...edit, marks } },
          };
        });
        schedulePrayerCloudSync();
      },

      resetDay: dateKey => {
        set(state => {
          const next = { ...state.byDay };
          delete next[dateKey];
          return {
            byDay: next,
            pending: {
              ...state.pending,
              [dateKey]: { reset: true, marks: {} },
            },
          };
        });
        schedulePrayerCloudSync();
      },

      mergeFromRemote: remoteByDay =>
        set(state => {
          const byDay = { ...remoteByDay };
          for (const [date, edit] of Object.entries(state.pending)) {
            const log: DayPrayerLog = edit.reset ? {} : { ...byDay[date] };
            for (const prayer of FIVE_DAILY_PRAYERS) {
              const mark = edit.marks[prayer];
              if (mark === 'clear') delete log[prayer];
              else if (mark) log[prayer] = mark;
            }
            if (Object.keys(log).length) byDay[date] = log;
            else delete byDay[date];
          }
          return { byDay };
        }),

      pruneOldEntries: () =>
        set(state => {
          const next = { ...state.byDay };
          const cutoffFormat = dayjs()
            .subtract(365, 'day')
            .format('YYYY-MM-DD');
          let changed = false;
          for (const dateKey of Object.keys(next)) {
            if (dateKey < cutoffFormat) {
              delete next[dateKey];
              changed = true;
            }
          }
          if (changed) {
            return { byDay: next };
          }
          return state;
        }),
    }),
    {
      name: 'sazda-prayer-tracker',
      storage: zustandStorage,
      partialize: s => ({ byDay: s.byDay, pending: s.pending }),
      onRehydrateStorage: () => state => {
        // MMKV hydrates during store creation. A frame may never run in a
        // background notification task, or may belong to a different account.
        Promise.resolve().then(() => {
          if (state && usePrayerTrackerStore.getState() === state) {
            state.pruneOldEntries();
          }
        });
      },
    },
  ),
);
