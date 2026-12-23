import { useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';
import dayjs from 'dayjs';
import {
  computePrayerWidgetSnapshot,
  computePrayerWidgetTimelineEntries,
  pushPrayerWidgetSnapshotToNative,
  type PrayerWidgetSnapshot,
} from '../features/prayerWidget';
import type { PrayerTimingsDay } from '../services/prayerTimesApi';
import { usePrayerLocationStore } from '../store/prayerLocationStore';
import { scheduledDays } from '../services/notifications/reminderSync';

/** Native countdowns run independently. Republish only when data or the day changes. */
export function usePrayerWidgetSnapshot(
  todayDateKey: string,
  todayTimings: PrayerTimingsDay | null,
  tomorrowTimings: PrayerTimingsDay | null,
  yesterdayTimings: PrayerTimingsDay | null,
): PrayerWidgetSnapshot | null {
  const saved = usePrayerLocationStore(s => s.saved);
  const [resumed, setResumed] = useState(0);
  useEffect(() => {
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') setResumed(x => x + 1);
    });
    return () => sub.remove();
  }, []);

  const snapshot = useMemo<PrayerWidgetSnapshot | null>(() => {
    void resumed;
    if (!saved) return null;
    const now = dayjs();
    const days = scheduledDays({
      day: todayDateKey.split('-').reverse().join('-'),
      today: todayTimings ?? undefined,
      tomorrow: tomorrowTimings ?? undefined,
    });
    if (days.length < 2) return null;
    const timeline = days
      .slice(0, -1)
      .flatMap(({ date, timings }, index) =>
        computePrayerWidgetTimelineEntries(
          date,
          dayjs(date).format('DD-MM-YYYY'),
          timings,
          days[index + 1].timings,
          index ? days[index - 1].timings : yesterdayTimings,
        ),
      );
    const current = computePrayerWidgetSnapshot(
      now.toDate(),
      now.format('DD-MM-YYYY'),
      days[0].timings,
      days[1].timings,
      yesterdayTimings,
    );
    const last = days[days.length - 1].date;
    // Wake the providers once more to retire the final day's rows.
    timeline.push({
      ...timeline[timeline.length - 1],
      atMs: dayjs(last).startOf('day').valueOf(),
      isStale: true,
      dateKey: dayjs(last).format('DD-MM-YYYY'),
      schedule: [],
      mode: 'between',
      title: 'Open Sazda',
      subtitle: 'Refresh prayer times',
      countdownToNextMs: 0,
      countdownLabelMin: '—',
      highlight: null,
      periodNote: undefined,
    });
    const firstFuture = timeline.findIndex(entry => entry.atMs > now.valueOf());
    return {
      ...current,
      city: saved.city,
      timeline: timeline.slice(Math.max(0, firstFuture - 1)),
    };
  }, [
    resumed,
    saved,
    todayDateKey,
    todayTimings,
    tomorrowTimings,
    yesterdayTimings,
  ]);

  useEffect(() => {
    if (snapshot) pushPrayerWidgetSnapshotToNative(JSON.stringify(snapshot));
  }, [snapshot]);

  return snapshot;
}
