import notifee, { AuthorizationStatus } from '@notifee/react-native';
import { Platform } from 'react-native';
import dayjs from 'dayjs';
import { calculationKey } from '../../features/prayerCalc/regional';
import {
  getPrayerCalculation,
  usePrayerLocationStore,
} from '../../store/prayerLocationStore';
import { useAdhanSettingsStore } from '../../store/adhanSettingsStore';
import { ensurePrayerTimesCache } from '../../features/prayerTimesCache';
import { validateDaySchedule } from '../../features/prayerTimesCache/validate';
import { mmkv } from '../storage';
import { rescheduleAdhanReminders } from './prayerReminders';
import { rescheduleGeneralAndSeasonalReminders } from './generalReminders';
import type { PrayerTimingsDay } from '../prayerTimesApi';
import type { PrayerDay } from './prayerPlan';

// Reserve space for general and seasonal notifications even with all follow-ups enabled.
const WINDOW_DAYS = Platform.OS === 'android' ? 4 : 5;
const LAST_EXTENSION = 'sazda-prayer-extension-date';
type LiveTimes = {
  day: string;
  today?: PrayerTimingsDay;
  tomorrow?: PrayerTimingsDay;
};

const RECENT_TIMES = 'sazda-recent-prayer-times';
type Recent = { place: string; days: Record<string, PrayerTimingsDay> };
function recentTimes(place: string): Recent {
  try {
    const raw = mmkv.getString(RECENT_TIMES);
    const data = raw && JSON.parse(raw);
    if (data?.place === place && data.days) return data;
  } catch {
    // A malformed snapshot can be regenerated from the offline schedule.
  }
  return { place, days: {} };
}

function placeKey(
  lat: number,
  lon: number,
  timezone: string,
  calc = getPrayerCalculation(),
) {
  return [lat.toFixed(3), lon.toFixed(3), timezone, calculationKey(calc)].join(
    '/',
  );
}

// Home can use the same schedule as pending alerts while requests are in flight.
// This read never recalculates times, changes notifications or seeds the API cache.
export function savedPrayerWindow(
  lat: number,
  lon: number,
  day: string,
  zone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
  calc = getPrayerCalculation(),
) {
  const days = recentTimes(placeKey(lat, lon, zone, calc)).days;
  const read = (date: string) => {
    const times = days[date];
    if (!times) return null;
    const order = [
      times.Fajr,
      times.Sunrise,
      times.Dhuhr,
      times.Asr,
      times.Maghrib,
      times.Isha,
    ];
    let last = -1;
    for (const value of order) {
      if (typeof value !== 'string') return null;
      const parts = /^(\d{1,2}):([0-5]\d)(?:\s.*)?$/.exec(value);
      if (!parts || Number(parts[1]) > 23) return null;
      const minutes = Number(parts[1]) * 60 + Number(parts[2]);
      if (minutes < last) return null;
      last = minutes;
    }
    return times;
  };
  const today = read(day);
  const tomorrow = read(dayjs(day).add(1, 'day').format('YYYY-MM-DD'));
  if (!today || !tomorrow) return null;
  return {
    today,
    tomorrow,
    yesterday: read(dayjs(day).subtract(1, 'day').format('YYYY-MM-DD')),
  };
}

export function scheduledDays(
  live?: LiveTimes,
  includeLastNight = false,
): PrayerDay[] {
  const saved = usePrayerLocationStore.getState().saved;
  if (!saved) return [];
  const now = dayjs();
  const timezoneId = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const calc = getPrayerCalculation();
  const cache = ensurePrayerTimesCache({
    calc,
    ...saved,
    timezoneId,
    timezoneOffsetMin: now.utcOffset(),
    locationThresholdKm: 0.1,
  });
  if (
    !cache ||
    cache.meta.timezoneId !== timezoneId ||
    calculationKey(cache.meta.calc) !== calculationKey(calc)
  )
    return [];
  const place = placeKey(saved.latitude, saved.longitude, timezoneId);
  const previous = recentTimes(place);
  const days: PrayerDay[] = [];
  const yesterday = now.subtract(1, 'day');
  const lastNight = previous.days[yesterday.format('YYYY-MM-DD')];
  if (includeLastNight && lastNight) {
    days.push({ date: yesterday.toDate(), timings: lastNight });
  }
  for (let offset = 0; offset < WINDOW_DAYS; offset++) {
    const date = now.add(offset, 'day');
    const local = cache.days[date.format('YYYY-MM-DD')];
    if (!validateDaySchedule(local)) return [];
    const override =
      live?.day === now.format('YYYY-MM-DD')
        ? [live.today, live.tomorrow][offset]
        : undefined;
    const timings = override ??
      previous.days[date.format('YYYY-MM-DD')] ?? {
        ...local.wall,
        Sunset: local.wall.Maghrib,
      };
    days.push({ date: date.toDate(), timings });
  }
  // Only reminder sync persists this window. Widget rendering can also read it.
  if (includeLastNight) {
    const next = Object.fromEntries(
      days.map(d => [dayjs(d.date).format('YYYY-MM-DD'), d.timings]),
    );
    const value = JSON.stringify({ place, days: next });
    if (mmkv.getString(RECENT_TIMES) !== value) mmkv.set(RECENT_TIMES, value);
  }
  return days;
}

let queue = Promise.resolve();
export function refreshReminders(live?: LiveTimes, extendOnly = false) {
  const location = usePrayerLocationStore.getState().saved;
  const selection = calculationKey(getPrayerCalculation());
  // Settings changes, foreground events and notification delivery can overlap.
  queue = queue
    .then(async () => {
      const key = dayjs().format('YYYY-MM-DD');
      if (extendOnly && mmkv.getString(LAST_EXTENSION) === key) return;
      const { authorizationStatus } = await notifee.getNotificationSettings();
      if (
        authorizationStatus !== AuthorizationStatus.AUTHORIZED &&
        authorizationStatus !== AuthorizationStatus.PROVISIONAL
      )
        return;

      // A queued refresh can outlive the location or method that produced it.
      if (
        live &&
        (location !== usePrayerLocationStore.getState().saved ||
          selection !== calculationKey(getPrayerCalculation()))
      )
        return;
      const days = scheduledDays(live, true);
      if (!extendOnly) {
        const today = days.find(
          d => dayjs(d.date).format('YYYY-MM-DD') === key,
        );
        await rescheduleGeneralAndSeasonalReminders(
          today?.timings ?? live?.today ?? null,
        ).catch(error => {
          if (__DEV__)
            console.warn('Unable to refresh general reminders', error);
        });
      }
      if (extendOnly && !useAdhanSettingsStore.getState().masterEnabled) return;
      await rescheduleAdhanReminders(days, extendOnly);
      if (days.length) mmkv.set(LAST_EXTENSION, key);
    })
    .catch(error => {
      if (__DEV__) console.warn('Unable to refresh reminders', error);
    });
  return queue;
}
