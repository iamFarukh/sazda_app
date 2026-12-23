import notifee, { RepeatFrequency } from '@notifee/react-native';
import { prayerPlan } from '../../src/services/notifications/prayerPlan';
import {
  savedPrayerWindow,
  scheduledDays,
} from '../../src/services/notifications/reminderSync';
import { rescheduleAdhanReminders } from '../../src/services/notifications/prayerReminders';
import {
  rescheduleGeneralAndSeasonalReminders,
  GENERAL_TRIGGER_IDS,
} from '../../src/services/notifications/generalReminders';
import { computePrayerWidgetTimelineEntries } from '../../src/features/prayerWidget/engine';
import { useAdhanSettingsStore } from '../../src/store/adhanSettingsStore';
import { useGeneralNotificationSettingsStore } from '../../src/store/generalNotificationSettingsStore';
import { usePrayerLocationStore } from '../../src/store/prayerLocationStore';

const timings = {
  Fajr: '05:33',
  Sunrise: '06:55',
  Dhuhr: '12:15',
  Asr: '15:40',
  Sunset: '18:01',
  Maghrib: '18:01',
  Isha: '19:27',
};
const today = { date: new Date(2026, 11, 22), timings };
const tomorrow = {
  date: new Date(2026, 11, 23),
  timings: { ...timings, Fajr: '05:34' },
};
const fajr = {
  Fajr: true,
  Dhuhr: false,
  Asr: false,
  Maghrib: false,
  Isha: false,
};
const create = jest.mocked(notifee.createTriggerNotification);

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers().setSystemTime(new Date(2026, 11, 22, 5, 34));
  useAdhanSettingsStore.getState().setMasterEnabled(true);
});
afterEach(() => {
  jest.useRealTimers();
});

it('compares each delayed trigger independently after reopening', () => {
  const plan = () => prayerPlan([today], fajr, fajr, 3, 10, {});
  expect(plan().map(a => new Date(a.timestamp).getMinutes())).toEqual([36, 46]);
  jest.setSystemTime(new Date(2026, 11, 22, 5, 37));
  expect(plan().map(a => a.followUp)).toEqual([true]);
  expect(
    prayerPlan([today], fajr, fajr, 3, 10, {
      '2026-12-22': { Fajr: 'prayed' },
    }),
  ).toEqual([]);
});

it('schedules tomorrow from the new day, with a distinct ID', () => {
  const plan = prayerPlan([today, tomorrow], fajr, fajr, 3, 10, {});
  expect(plan[2].timestamp).toBe(new Date(2026, 11, 23, 5, 37).getTime());
  expect(new Set(plan.map(a => a.id)).size).toBe(4);
});

it('retains the previous Isha delay and cached Fajr when cold starting after midnight', () => {
  usePrayerLocationStore.getState().setSaved({
    latitude: 19.076,
    longitude: 72.8777,
    city: 'Mumbai',
    updatedAt: Date.now(),
  });
  const night = { ...timings, Isha: '23:59' };
  scheduledDays(
    { day: '2026-12-22', today: night, tomorrow: tomorrow.timings },
    true,
  );
  jest.setSystemTime(new Date(2026, 11, 23, 0, 1));
  const days = scheduledDays(undefined, true);
  const all = { ...fajr, Isha: true };
  const plan = prayerPlan(days, all, all, 3, 10, {});
  expect(plan[0].timestamp).toBe(new Date(2026, 11, 23, 0, 2).getTime());
  expect(plan[1].followUp).toBe(true);
  expect(plan[2].timestamp).toBe(new Date(2026, 11, 23, 5, 37).getTime());
});

it('only reuses matched reminder days for the same location, date and time zone', () => {
  usePrayerLocationStore.getState().setSaved({
    latitude: 19.076,
    longitude: 72.8777,
    city: 'Mumbai',
    updatedAt: Date.now(),
  });
  scheduledDays(
    { day: '2026-12-22', today: timings, tomorrow: tomorrow.timings },
    true,
  );
  const saved = savedPrayerWindow(19.076, 72.8777, '2026-12-22');
  expect(saved?.today).toEqual(timings);
  expect(saved?.tomorrow.Fajr).toBe('05:34');
  expect(savedPrayerWindow(19.076, 72.8777, '2026-12-23')?.yesterday).toEqual(
    timings,
  );
  expect(
    savedPrayerWindow(19.076, 72.8777, '2026-12-22', 'another-zone'),
  ).toBeNull();
  expect(savedPrayerWindow(19.076, 73, '2026-12-22')).toBeNull();
  expect(savedPrayerWindow(19.076, 72.8777, '2027-01-22')).toBeNull();
});

it('rejects a malformed cached schedule before showing a prayer shortcut', () => {
  usePrayerLocationStore.getState().setSaved({
    latitude: 19.076,
    longitude: 72.8777,
    city: 'Mumbai',
    updatedAt: Date.now(),
  });
  scheduledDays(
    {
      day: '2026-12-22',
      today: { ...timings, Fajr: '32:00' },
      tomorrow: tomorrow.timings,
    },
    true,
  );
  expect(savedPrayerWindow(19.076, 72.8777, '2026-12-22')).toBeNull();
});

it('keeps pending alarms without timing data', async () => {
  await rescheduleAdhanReminders([]);
  expect(notifee.cancelTriggerNotifications).not.toHaveBeenCalled();
  expect(create).not.toHaveBeenCalled();
});

it('replaces the changed alarm only when switching to silent', async () => {
  await rescheduleAdhanReminders([today]);
  const pending = create.mock.calls.map(([notification, trigger]) => ({
    notification,
    trigger,
  }));
  jest.mocked(notifee.getTriggerNotifications).mockResolvedValueOnce(pending);
  create.mockClear();
  useAdhanSettingsStore.getState().setPrayerVolumeMode('Fajr', 'SILENT');
  await rescheduleAdhanReminders([today]);
  expect(create).toHaveBeenCalledTimes(1);
  expect(create.mock.calls[0][0].id).toBe('sazda-adhan-Fajr-2026-12-22');
  expect(create.mock.calls[0][0].ios?.sound).toBeUndefined();
});

it('repeats the Quran reminder daily without requiring prayer times', async () => {
  useGeneralNotificationSettingsStore.getState().setQuranReminderEnabled(true);
  await rescheduleGeneralAndSeasonalReminders(null);
  expect(create).toHaveBeenCalledWith(
    expect.objectContaining({ id: GENERAL_TRIGGER_IDS.quran }),
    expect.objectContaining({ repeatFrequency: RepeatFrequency.DAILY }),
  );
});

it('switches all five widget rows at midnight and uses tomorrow’s Fajr', () => {
  const first = computePrayerWidgetTimelineEntries(
    today.date,
    '22-12-2026',
    timings,
    tomorrow.timings,
  );
  const next = computePrayerWidgetTimelineEntries(
    tomorrow.date,
    '23-12-2026',
    tomorrow.timings,
    timings,
    timings,
  );
  expect(first.every(row => row.atMs < tomorrow.date.getTime())).toBe(true);
  expect(next[0].atMs).toBe(tomorrow.date.getTime());
  expect(next[0].dateKey).toBe('23-12-2026');
  expect(next[0].schedule).toHaveLength(5);
  expect(next[0].schedule[0].timeMillis).toBe(
    new Date(2026, 11, 23, 5, 34).getTime(),
  );
  expect(
    next.every(row =>
      row.schedule.every(p => new Date(p.timeMillis).getDate() === 23),
    ),
  ).toBe(true);
});

it('invalidates the reminder window on method and madhhab changes and recalculates offline', () => {
  const store = usePrayerLocationStore.getState();
  const day = '2026-12-22';
  const lat = 18.9322,
    lon = 72.8264;
  store.setSaved({
    latitude: lat,
    longitude: lon,
    city: 'Mumbai',
    updatedAt: Date.now(),
    countryCode: 'IN',
  });
  const saved = () => savedPrayerWindow(lat, lon, day);
  try {
    scheduledDays({ day, today: timings, tomorrow: tomorrow.timings }, true);
    expect(saved()?.today).toEqual(timings);
    store.setPreferences({ method: 'auto', asrMadhab: 'shafi' });
    expect(saved()).toBeNull();
    const standard = scheduledDays(undefined, true)[0].timings;
    expect(saved()?.today).toEqual(standard);
    store.setPreferences({ method: 'auto', asrMadhab: 'auto' });
    expect(saved()).toBeNull();
    const hanafi = scheduledDays(undefined, true)[0].timings;
    expect(hanafi.Asr > standard.Asr).toBe(true);
    expect(hanafi.Fajr).toBe(standard.Fajr);
    store.setPreferences({ method: 'ISNA', asrMadhab: 'auto' });
    expect(saved()).toBeNull();
    const isna = scheduledDays(undefined, true)[0].timings;
    expect(isna.Fajr).not.toEqual(hanafi.Fajr);
  } finally {
    store.setPreferences(store.preferences);
  }
});
