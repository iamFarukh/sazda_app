import type { PrayerTimingsDay } from '../services/prayerTimesApi';
import {
  FIVE_DAILY_PRAYERS,
  type FiveDailyPrayer,
} from '../store/prayerTrackerStore';
import { parseTimeOnLocalDay } from './prayerSchedule';
import { formatHhmmTo12h } from './prayerTimesDisplay';

export type NextSalahHint = {
  name: FiveDailyPrayer;
  at: Date;
  label12h: string;
};

export function getNextSalahFromTodayTimings(
  now: Date,
  timings: PrayerTimingsDay,
  tomorrow?: PrayerTimingsDay | null,
): NextSalahHint | null {
  for (const name of FIVE_DAILY_PRAYERS) {
    const at = parseTimeOnLocalDay(timings[name], now);
    if (at > now) return { name, at, label12h: formatHhmmTo12h(timings[name]) };
  }
  // Never reuse today's Fajr for tomorrow. Advance by a local calendar day,
  // including on nights where the UTC offset changes.
  if (!tomorrow) return null;
  const nextDay = new Date(now);
  nextDay.setDate(nextDay.getDate() + 1);
  return {
    name: 'Fajr',
    at: parseTimeOnLocalDay(tomorrow.Fajr, nextDay),
    label12h: formatHhmmTo12h(tomorrow.Fajr),
  };
}
