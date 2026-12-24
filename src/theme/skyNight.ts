import { useLayoutEffect } from 'react';
import { AppState, DeviceEventEmitter } from 'react-native';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import {
  prayerDayQuery,
  type PrayerTimingsDay,
} from '../services/prayerTimesApi';
import { savedPrayerWindow } from '../services/notifications/reminderSync';
import { formatIsoDayKey, localDayTimings } from '../features/prayerCalc';
import {
  resolveCalculation,
  calculationKey,
} from '../features/prayerCalc/regional';
import { usePrayerLocationStore } from '../store/prayerLocationStore';
import { useThemeStore } from '../store/themeStore';
import { useIslamicContext } from '../hooks/useIslamicContext';
import { solarPalette, solarSample, solarStops } from './solarTheme';
import { useSkyNight } from './skyNightStore';

function dayPlan(now: Date, client?: QueryClient) {
  const { saved, preferences } = usePrayerLocationStore.getState();
  const date = formatIsoDayKey(now);
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const calc = resolveCalculation(preferences, saved?.countryCode, zone);
  // The prayer API returns local wall times. After travel, don't interpret
  // yesterday's coordinates in the new time zone while GPS catches up.
  const coords =
    saved &&
    Number.isFinite(saved.latitude) &&
    Number.isFinite(saved.longitude) &&
    Math.abs(saved.latitude) <= 90 &&
    Math.abs(saved.longitude) <= 180 &&
    (!saved.timezoneId || saved.timezoneId === zone)
      ? { lat: saved.latitude, lon: saved.longitude }
      : null;
  const query = prayerDayQuery(
    coords,
    date.split('-').reverse().join('-'),
    calc,
    false,
  );
  const live = coords && client?.getQueryData<PrayerTimingsDay>(query.queryKey);
  const key = [zone, date, coords?.lat, coords?.lon, calculationKey(calc)].join(
    '/',
  );
  if (plan?.key === key && plan.live === live) return plan;
  let stops = live && solarStops(live);
  if (!stops && coords && saved) {
    const cached = savedPrayerWindow(
      coords.lat,
      coords.lon,
      date,
      zone,
      calc,
    )?.today;
    stops = cached && solarStops(cached);
    if (!stops) {
      const local = localDayTimings(now, saved, calc);
      stops = local && solarStops(local);
    }
  }
  return {
    key,
    date,
    live,
    queryKey: query.queryKey,
    stops: stops ?? solarStops()!,
    approximate: !stops,
  };
}

type Plan = {
  key: string;
  date: string;
  live: PrayerTimingsDay | null | undefined;
  queryKey: readonly unknown[];
  stops: NonNullable<ReturnType<typeof solarStops>>;
  approximate: boolean;
};
let plan: Plan | undefined;
let last = '';

function publish(now: Date, day: Plan) {
  const sample = solarSample(day.stops, now);
  const { config } = useIslamicContext.getState();
  const key = [
    sample.phase,
    sample.paper,
    sample.sky,
    sample.glow,
    config.mode,
    day.approximate,
  ].join('/');
  if (key !== last) {
    last = key;
    const solar = solarPalette(sample, config, useSkyNight.getState().solar);
    useSkyNight.setState({
      night: solar.night,
      solar,
      approximate: day.approximate,
    });
  }
  return sample.wake;
}

// MMKV hydrates synchronously. Resolve the first paper before rendering the
// navigation tree, even on a reduced-motion launch without a splash fade.
if (useThemeStore.getState().preference === 'auto') {
  const now = new Date();
  plan = dayPlan(now);
  publish(now, plan);
}

export function SkyNightSync() {
  const client = useQueryClient();
  const auto = useThemeStore(s => s.preference === 'auto');
  useLayoutEffect(() => {
    if (!auto) return;
    let timer: ReturnType<typeof setTimeout>;
    const stop = () => clearTimeout(timer);
    function sync(refresh = false) {
      stop();
      if (
        AppState.currentState === 'background' ||
        AppState.currentState === 'inactive'
      )
        return;
      const now = new Date();
      if (refresh || !plan || plan.date !== formatIsoDayKey(now)) {
        useIslamicContext.getState().revalidate();
        plan = dayPlan(now, client);
      }
      const wake = publish(now, plan);
      timer = setTimeout(sync, Math.max(1000, wake - Date.now()));
    }
    const refresh = () => sync(true);
    const state = AppState.addEventListener('change', status => {
      if (status === 'active') refresh();
      else stop();
    });
    const travel = DeviceEventEmitter.addListener(
      'SazdaTimeZoneChanged',
      refresh,
    );
    const location = usePrayerLocationStore.subscribe((next, previous) => {
      if (
        next.saved !== previous.saved ||
        next.preferences !== previous.preferences
      )
        refresh();
    });
    // Observe only an existing prayer response. No fetch, retries, cache pin
    // or extra observer for tomorrow, yesterday or another location.
    const cache = client.getQueryCache().subscribe(event => {
      if (event.type !== 'updated' || event.action.type !== 'success') return;
      const key = event.query.queryKey;
      if (
        key[0] === 'prayerTimes' &&
        plan?.queryKey.every((part, i) => part === key[i])
      )
        refresh();
    });
    refresh();
    return () => {
      stop();
      state.remove();
      travel.remove();
      location();
      cache();
    };
  }, [auto, client]);
  return null;
}
