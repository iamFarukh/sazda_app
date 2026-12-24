import { useEffect, useRef, useState } from 'react';
import dayjs from 'dayjs';
import { useQuery } from '@tanstack/react-query';
import notifee, { AuthorizationStatus } from '@notifee/react-native';
import { usePrayerCalculation } from '../../store/prayerLocationStore';
import { prayerDayQuery } from '../../services/prayerTimesApi';
import {
  computePrayerHeroState,
  parseTimeOnLocalDay,
} from '../../utils/prayerSchedule';
import { useSimpleGeolocation } from '../../hooks/useSimpleGeolocation';
import { useAdhanSettingsStore } from '../../store/adhanSettingsStore';
import { useNotificationOnboardingStore } from '../../store/notificationOnboardingStore';
import { useWelcomeNotificationStore } from '../../store/welcomeNotificationStore';
import { buildWelcomeContextNotificationPayload } from '../../services/notifications/welcomeContextNotification';
import { displayWelcomeContextNotification } from '../../services/notifications/prayerReminders';

const WELCOME_DELAY_MIN_MS = 5000;
const WELCOME_DELAY_MAX_MS = 10000;

/**
 * After the user enables notifications (modal or Adhan master toggle), sends one contextual
 * local notification 5–10s later with live prayer / makruh state at fire time.
 */
export function WelcomeContextNotificationScheduler() {
  const master = useAdhanSettingsStore(s => s.masterEnabled);
  const pending = useNotificationOnboardingStore(
    s => s.pendingWelcomeContextNotification,
  );
  const sent = useWelcomeNotificationStore(
    s => s.hasSentWelcomeContextNotification,
  );
  const previous = useRef(master);
  useEffect(() => {
    if (previous.current !== master && !sent) {
      useNotificationOnboardingStore
        .getState()
        .setPendingWelcomeContextNotification(master);
    }
    previous.current = master;
  }, [master, sent]);
  // Don't mount query observers (or their timers) until there is a request.
  return master && pending && !sent ? <PendingWelcome /> : null;
}

function PendingWelcome() {
  const { coords } = useSimpleGeolocation();
  const calc = usePrayerCalculation();
  const [date, setDate] = useState(() => dayjs().startOf('day'));
  useEffect(() => {
    const midnight = setTimeout(
      () => setDate(dayjs().startOf('day')),
      Math.max(1, date.add(1, 'day').valueOf() - Date.now()),
    );
    return () => clearTimeout(midnight);
  }, [date]);

  const today = useQuery(
    prayerDayQuery(coords, date.format('DD-MM-YYYY'), calc),
  ).data;
  const tomorrow = useQuery(
    prayerDayQuery(coords, date.add(1, 'day').format('DD-MM-YYYY'), calc),
  ).data;
  const beforeFajr =
    !!today &&
    Date.now() < parseTimeOnLocalDay(today.Fajr, date.toDate()).getTime();
  const previous = useQuery(
    prayerDayQuery(
      coords,
      date.subtract(1, 'day').format('DD-MM-YYYY'),
      calc,
      beforeFajr,
    ),
  );
  const yesterday = beforeFajr ? previous.data : null;
  const waiting = beforeFajr && previous.isPending;
  useEffect(() => {
    if (!today || !tomorrow || waiting) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    const finish = () =>
      useNotificationOnboardingStore
        .getState()
        .setPendingWelcomeContextNotification(false);
    notifee
      .getNotificationSettings()
      .then(settings => {
        if (cancelled) return;
        const authorized =
          settings.authorizationStatus === AuthorizationStatus.AUTHORIZED ||
          settings.authorizationStatus === AuthorizationStatus.PROVISIONAL;
        if (!authorized) {
          finish();
          return;
        }
        const delay =
          WELCOME_DELAY_MIN_MS +
          Math.floor(
            Math.random() * (WELCOME_DELAY_MAX_MS - WELCOME_DELAY_MIN_MS),
          );
        timer = setTimeout(async () => {
          if (
            cancelled ||
            !useAdhanSettingsStore.getState().masterEnabled ||
            useWelcomeNotificationStore.getState()
              .hasSentWelcomeContextNotification
          )
            return;
          const now = new Date();
          if (!date.isSame(now, 'day')) {
            setDate(dayjs(now).startOf('day'));
            return;
          }
          try {
            const hero = computePrayerHeroState(
              now,
              today,
              tomorrow,
              yesterday ?? null,
            );
            await displayWelcomeContextNotification(
              buildWelcomeContextNotificationPayload(hero),
            );
          } catch {
            // A native delivery failure must not repeat the welcome indefinitely.
          } finally {
            useWelcomeNotificationStore.getState().markWelcomeContextSent();
            finish();
          }
        }, delay);
      })
      .catch(() => {
        if (!cancelled) finish();
      });
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [today, tomorrow, yesterday, waiting, date]);
  return null;
}
