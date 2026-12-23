import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppState, DeviceEventEmitter } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import {
  prayerDayQuery,
  type PrayerTimingsDay,
} from '../services/prayerTimesApi';
import { savedPrayerWindow } from '../services/notifications/reminderSync';
import { fetchAndPersistPrayerLocation } from '../services/location/prayerLocationGps';
import { methods, schools } from '../features/prayerCalc/regional';
import { localDayTimings } from '../features/prayerCalc';
import {
  usePrayerCalculation,
  usePrayerLocationStore,
} from '../store/prayerLocationStore';
import {
  computePrayerHeroState,
  formatCountdown,
  formatTime12h,
  parseTimeOnLocalDay,
  type PrayerHeroState,
} from '../utils/prayerSchedule';
import { prayerDisplayLabel } from '../utils/prayerDisplayLabel';

export type UsePrayerTimesHomeResult = {
  coords: { lat: number; lon: number } | null;
  permissionDenied: boolean;
  locationStatus: string;
  locationAction: string;
  locating: boolean;
  locationError: string | null;
  requestLocation: () => Promise<void>;
  prayerLoading: boolean;
  prayerError: boolean;
  refetchPrayers: () => Promise<void>;
  /** Live hero state; null until data ready */
  clockTime: number;
  hero: PrayerHeroState | null;
  /** Updates every tick for countdown */
  countdownLabel: string;
  currentPrayerLabel: string;
  currentPrayerTimeLabel: string;
  nextPrayerLabel: string;
  locationLine: string;
  /** City for header / location bar */
  locationCityLabel: string;
  /** Aladhan method name for small print */
  methodNote: string;
  /** Waiting on yesterday’s times for pre-Fajr night state */
  waitingNightData: boolean;
  /** Today’s full timings row (for lists); null until loaded */
  todayTimings: PrayerTimingsDay | null;
  /** Makruh / between-prayers guidance from `computePrayerHeroState` */
  prayerPeriodNote: string | null;
  /** Local calendar day key `DD-MM-YYYY` (rolls with home tick). */
  todayDateKey: string;
  /** For widgets / glance UI (same queries as hero). */
  tomorrowTimings: PrayerTimingsDay | null;
  yesterdayTimings: PrayerTimingsDay | null;
  /** True when local time is before today's Fajr (night / next Fajr). */
  nowBeforeFajr: boolean;
};

const deviceZone = () =>
  Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

export function usePrayerTimesHome(): UsePrayerTimesHomeResult {
  const saved = usePrayerLocationStore(s => s.saved);
  const coords = useMemo(
    () => (saved ? { lat: saved.latitude, lon: saved.longitude } : null),
    [saved],
  );

  const status = usePrayerLocationStore(s => s.status);
  const locationError = usePrayerLocationStore(s => s.locationError);
  const permissionDenied = status === 'denied' || status === 'blocked';
  const locating = status === 'requesting';
  const locationAction =
    status === 'blocked'
      ? 'Open settings'
      : saved && !permissionDenied
      ? 'Refresh location'
      : 'Enable location';
  const requestLocation = useCallback(
    () => fetchAndPersistPrayerLocation(true),
    [],
  );
  const [active, setActive] = useState(AppState.currentState === 'active');
  const [zone, setZone] = useState(deviceZone);
  const [tick, setTick] = useState(Date.now);
  const enabled = !!coords;

  useEffect(() => {
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') setZone(deviceZone());
      setActive(state === 'active');
    });
    const travel = DeviceEventEmitter.addListener(
      'SazdaTimeZoneChanged',
      () => {
        setZone(deviceZone());
        setTick(Date.now());
      },
    );
    return () => {
      sub.remove();
      travel.remove();
    };
  }, []);

  // A focus effect, not useIsFocused, so tab switches don't re-render the
  // screen. Within the same minute the tick below keeps its previous value.
  useFocusEffect(
    useCallback(() => {
      if (!active) return;
      // A saved location is immediately usable while a tab is coming into view.
      const refresh = () => {
        fetchAndPersistPrayerLocation();
      };
      const idle = enabled
        ? requestIdleCallback(refresh, { timeout: 1200 })
        : null;
      if (!enabled) refresh();
      const interval = 60_000;
      // Prayer starts are on wall-clock minutes. Don't wait up to 59 seconds
      // after a transition when the screen was opened mid-minute.
      let timer: ReturnType<typeof setTimeout>;
      const updateClock = () => {
        const now = Date.now();
        setTick(previous =>
          Math.floor(previous / interval) === Math.floor(now / interval)
            ? previous
            : now,
        );
        timer = setTimeout(updateClock, interval - (now % interval));
      };
      updateClock();
      return () => {
        clearTimeout(timer);
        if (idle != null) cancelIdleCallback(idle);
      };
      // A time zone change restarts the wall-clock alignment.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [active, enabled, zone]),
  );

  const dateKey = dayjs(tick).format('DD-MM-YYYY');
  const today = dayjs(tick);
  const yesterdayKey = today.subtract(1, 'day').format('DD-MM-YYYY');
  const tomorrowKey = today.add(1, 'day').format('DD-MM-YYYY');

  const calc = usePrayerCalculation();
  const todayQuery = useQuery(prayerDayQuery(coords, dateKey, calc));
  const tomorrowQuery = useQuery(prayerDayQuery(coords, tomorrowKey, calc));

  // Give Home an immediate schedule for the new calculation, including offline.
  // Never reuse a set of live times from another method or Asr preference.
  const savedWindow = useMemo(() => {
    if (!coords) return null;
    const day = dateKey.split('-').reverse().join('-');
    const recent = savedPrayerWindow(coords.lat, coords.lon, day, zone, calc);
    const local = (offset: number) =>
      localDayTimings(
        dayjs(day).add(offset, 'day').toDate(),
        { latitude: coords.lat, longitude: coords.lon },
        calc,
      );
    return {
      today: recent?.today ?? local(0),
      tomorrow: recent?.tomorrow ?? local(1),
      yesterday: recent?.yesterday ?? local(-1),
      cached: !!recent,
    };
  }, [coords, dateKey, zone, calc]);
  const todayTimes = todayQuery.data ?? savedWindow?.today;
  const tomorrowTimes = tomorrowQuery.data ?? savedWindow?.tomorrow;
  const nowBeforeFajr = useMemo(() => {
    if (!todayTimes) return false;
    return (
      tick < parseTimeOnLocalDay(todayTimes.Fajr, new Date(tick)).getTime()
    );
  }, [todayTimes, tick]);

  const yesterdayQuery = useQuery(
    prayerDayQuery(coords, yesterdayKey, calc, nowBeforeFajr),
  );

  const yesterdayTimes = yesterdayQuery.data ?? savedWindow?.yesterday;
  const waitingNightData =
    !!todayTimes &&
    !!tomorrowTimes &&
    nowBeforeFajr &&
    !yesterdayTimes &&
    yesterdayQuery.isPending;
  const hero = useMemo((): PrayerHeroState | null => {
    if (!todayTimes || !tomorrowTimes) return null;
    if (waitingNightData) return null;
    return computePrayerHeroState(
      new Date(tick),
      todayTimes,
      tomorrowTimes,
      yesterdayTimes ?? null,
    );
  }, [todayTimes, tomorrowTimes, yesterdayTimes, waitingNightData, tick]);

  const countdownLabel = hero ? formatCountdown(hero.countdownMs) : '—';

  const currentPrayerLabel = hero
    ? hero.currentPeriod === 'Night'
      ? 'Night (after Isha)'
      : hero.currentPeriod === 'BetweenFajrDhuhr'
      ? 'Between prayers'
      : hero.currentPeriod === 'MakruhBeforeDhuhr'
      ? 'Makruh time'
      : prayerDisplayLabel(hero.currentPeriod)
    : '—';

  const currentPrayerTimeLabel =
    hero && !hero.hideCurrentAdhanTime ? formatTime12h(hero.headlineTime) : '—';

  const nextPrayerLabel = hero
    ? prayerDisplayLabel(hero.countdownTargetName) +
      (hero.nextDay ? ' tomorrow' : '')
    : '—';

  const prayerPeriodNote = hero?.periodNote ?? null;

  const locationStatus = !saved
    ? locating
      ? 'Finding location…'
      : 'Location needed'
    : status !== 'ready'
    ? 'Saved location'
    : saved.approximate
    ? 'Approximate location'
    : 'Current location';
  const locationCityLabel = !saved
    ? 'Set location'
    : saved.city === '…'
    ? `${saved.latitude.toFixed(2)}°, ${saved.longitude.toFixed(2)}°`
    : saved.city;
  const locationLine = saved
    ? `${locationCityLabel} · ${locationStatus}`
    : 'Location needed for salah times';

  const refetchPrayers = useCallback(async () => {
    if (!enabled) return;
    await Promise.all([
      todayQuery.refetch(),
      tomorrowQuery.refetch(),
      nowBeforeFajr ? yesterdayQuery.refetch() : undefined,
    ]);
  }, [enabled, nowBeforeFajr, todayQuery, tomorrowQuery, yesterdayQuery]);

  const usingSaved = savedWindow && (!todayQuery.data || !tomorrowQuery.data);
  return {
    coords,
    permissionDenied,
    locating,
    locationAction,
    locationStatus,
    locationError,
    requestLocation,
    prayerLoading:
      enabled &&
      ((!todayTimes && todayQuery.isPending) ||
        (!tomorrowTimes && tomorrowQuery.isPending)),
    prayerError:
      (!todayTimes && todayQuery.isError) ||
      (!tomorrowTimes && tomorrowQuery.isError),
    refetchPrayers,
    hero,
    countdownLabel,
    currentPrayerLabel,
    currentPrayerTimeLabel,
    nextPrayerLabel,
    locationLine,
    locationCityLabel,
    methodNote: `${methods[calc.method].name} · ${schools[calc.asrMadhab]}${
      usingSaved ? (savedWindow.cached ? ' · Saved' : ' · Offline') : ''
    }`,
    waitingNightData,
    todayTimings: todayTimes ?? null,
    prayerPeriodNote,
    clockTime: tick,
    todayDateKey: dateKey,
    tomorrowTimings: tomorrowTimes ?? null,
    yesterdayTimings: yesterdayTimes ?? null,
    nowBeforeFajr,
  };
}
