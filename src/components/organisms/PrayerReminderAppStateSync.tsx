import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import dayjs from 'dayjs';
import { useQuery } from '@tanstack/react-query';
import { usePrayerReminderStore } from '../../store/prayerReminderStore';
import { useAdhanSettingsStore } from '../../store/adhanSettingsStore';
import { useGeneralNotificationSettingsStore } from '../../store/generalNotificationSettingsStore';
import { usePrayerTrackerStore } from '../../store/prayerTrackerStore';
import { usePrayerCalculation } from '../../store/prayerLocationStore';
import { prayerDayQuery } from '../../services/prayerTimesApi';
import { refreshReminders } from '../../services/notifications/reminderSync';
import { useSimpleGeolocation } from '../../hooks/useSimpleGeolocation';

export function PrayerReminderAppStateSync() {
  const { coords } = useSimpleGeolocation();
  const [day, setDay] = useState(() => dayjs().format('YYYY-MM-DD'));
  const calc = usePrayerCalculation();
  const today = useQuery(
    prayerDayQuery(coords, dayjs(day).format('DD-MM-YYYY'), calc),
  ).data;
  const tomorrow = useQuery(
    prayerDayQuery(coords, dayjs(day).add(1, 'day').format('DD-MM-YYYY'), calc),
  ).data;

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const sync = () => {
      if (timer != null) clearTimeout(timer);
      timer = setTimeout(() => {
        const current = dayjs().format('YYYY-MM-DD');
        if (day !== current) setDay(current);
        else refreshReminders({ day, today, tomorrow });
      }, 160);
    };
    sync();
    const subscriptions = [
      useAdhanSettingsStore.subscribe(sync),
      usePrayerReminderStore.subscribe(sync),
      useGeneralNotificationSettingsStore.subscribe(sync),
      usePrayerTrackerStore.subscribe((s, prev) => {
        if (s.byDay[day] !== prev.byDay[day]) sync();
      }),
    ];
    const midnight = setTimeout(
      sync,
      dayjs().endOf('day').valueOf() - Date.now() + 1000,
    );
    const appState = AppState.addEventListener('change', state => {
      if (state === 'active') sync();
    });
    return () => {
      clearTimeout(midnight);
      if (timer != null) clearTimeout(timer);
      appState.remove();
      subscriptions.forEach(unsubscribe => unsubscribe());
    };
  }, [day, today, tomorrow, coords, calc]);
  return null;
}
