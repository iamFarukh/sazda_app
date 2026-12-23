import type { PrayerTimingsDay } from '../prayerTimesApi';
import type {
  DayPrayerLog,
  FiveDailyPrayer,
} from '../../store/prayerTrackerStore';
import { formatIsoDayKey } from '../../features/prayerCalc';

export type PrayerDay = { date: Date; timings: PrayerTimingsDay };
type Toggles = Record<FiveDailyPrayer, boolean>;
type Alarm = {
  id: string;
  prayer: FiveDailyPrayer;
  time: string;
  timestamp: number;
  followUp: boolean;
};

export function prayerPlan(
  days: PrayerDay[],
  enabled: Toggles,
  followUps: Toggles,
  adhanDelay: number,
  reminderDelay: number,
  logs: Record<string, DayPrayerLog>,
  now = Date.now(),
): Alarm[] {
  const alarms: Alarm[] = [];
  for (const { date, timings } of days) {
    const key = formatIsoDayKey(date);
    for (const prayer of Object.keys(enabled) as FiveDailyPrayer[]) {
      if (!enabled[prayer]) continue;
      const time = timings[prayer];
      const clock = /^(\d{1,2}):(\d{2})\b/.exec(time);
      if (!clock || +clock[1] > 23 || +clock[2] > 59) continue;
      const start = new Date(date).setHours(+clock[1], +clock[2], 0, 0);
      // Compare the final delivery times independently, including across midnight.
      const adhan = start + adhanDelay * 60000;
      const reminder = adhan + reminderDelay * 60000;
      if (adhan > now) {
        alarms.push({
          id: `sazda-adhan-${prayer}-${key}`,
          prayer,
          time,
          timestamp: adhan,
          followUp: false,
        });
      }
      if (
        followUps[prayer] &&
        logs[key]?.[prayer] !== 'prayed' &&
        reminder > now
      ) {
        alarms.push({
          id: `sazda-adhan-followup-${prayer}-${key}`,
          prayer,
          time,
          timestamp: reminder,
          followUp: true,
        });
      }
    }
  }
  return alarms.sort((a, b) => a.timestamp - b.timestamp);
}
