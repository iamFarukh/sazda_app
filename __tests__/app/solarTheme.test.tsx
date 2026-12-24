import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { AppState, DeviceEventEmitter } from 'react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  solarPalette,
  solarSample,
  solarStops,
  type SolarPalette,
} from '../../src/theme/solarTheme';
import { islamicThemeConfig } from '../../src/theme/islamicThemeConfig';
import { SkyNightSync } from '../../src/theme/skyNight';
import { useSkyNight } from '../../src/theme/skyNightStore';
import { useThemeStore } from '../../src/store/themeStore';
import {
  getPrayerCalculation,
  usePrayerLocationStore,
} from '../../src/store/prayerLocationStore';
import { prayerDayQuery } from '../../src/services/prayerTimesApi';
import { savedPrayerWindow } from '../../src/services/notifications/reminderSync';

jest.mock('../../src/services/notifications/reminderSync', () => ({
  savedPrayerWindow: jest.fn(),
}));

const winter = {
  Fajr: '05:49',
  Sunrise: '07:12 (IST)',
  Dhuhr: '12:26',
  Asr: '16:03',
  Sunset: '17:39',
  Maghrib: '17:45',
  Isha: '19:02',
};
const summer = {
  ...winter,
  Fajr: '03:49',
  Sunrise: '05:12',
  Sunset: '19:30',
  Isha: '20:52',
};
const at = (hours: number, minutes = 0) =>
  new Date(2026, 11, 24, hours, minutes);
function luminance(hex: string) {
  const channels = [1, 3, 5]
    .map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map(n => (n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4));
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}
function contrast(a: string, b: string) {
  const x = luminance(a),
    y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

test('sunrise, sunset and seasonal differences use wall times, not the next prayer', () => {
  const w = solarStops(winter)!,
    s = solarStops(summer)!;
  expect(solarSample(w, at(7, 12)).phase).toBe('Sunrise');
  expect(solarSample(w, at(17, 39)).phase).toBe('Sunset');
  expect(solarSample(s, at(17, 39)).phase).toBe('Afternoon');
  expect(solarSample(w, at(6)).paper).not.toBe(solarSample(s, at(6)).paper);
  expect(solarStops({ ...winter, Sunrise: '26:99' })).toBeNull();
  expect(solarStops({ ...winter, Sunset: '04:30' })).toBeNull();
  expect(solarSample(solarStops()!, at(1)).phase).toBe('Deep night');
});

test.each([winter, summer])(
  'every scheduled palette preserves text contrast through both ramps ($Sunrise)',
  day => {
    const stops = solarStops(day)!;
    const phases = new Set();
    let now = at(0);
    let visits = 0;
    let minimum = 100;
    let previous: SolarPalette | undefined;
    while (now < at(24)) {
      const sample = solarSample(stops, now);
      phases.add(sample.phase);
      const palette = solarPalette(sample, islamicThemeConfig.jummah, previous);
      const { home, colors, sky } = palette;
      const backgrounds = [home.paper, home.surface, home.soft, home.ivory];
      if (palette.fadePaper && previous) {
        expect(palette.night).toBe(previous.night);
        backgrounds.push(
          previous.home.paper,
          previous.home.surface,
          previous.home.soft,
        );
      }
      previous = palette;
      for (const bg of backgrounds) {
        for (const fg of [
          home.ink,
          home.accent,
          home.muted,
          home.gold,
          colors.error,
          colors.primary,
          colors.secondary,
        ]) {
          minimum = Math.min(minimum, contrast(bg, fg));
        }
      }
      minimum = Math.min(
        minimum,
        contrast(sky, '#b4cdc8'),
        contrast(colors.primaryContainer, colors.onPrimaryContainer),
        contrast(colors.secondaryContainer, colors.onSecondaryContainer),
      );
      expect(sample.wake).toBeGreaterThan(now.getTime());
      now = new Date(sample.wake);
      visits++;
    }
    expect(minimum).toBeGreaterThanOrEqual(4.5);
    expect(phases.size).toBe(13);
    expect(visits).toBeLessThan(110);
    expect(now).toEqual(at(24));
  },
);

test('uses existing cache without fetching, pauses, recovers after hours and cancels in manual mode', () => {
  jest.useFakeTimers().setSystemTime(at(12, 30));
  const client = new QueryClient({
    defaultOptions: { queries: { gcTime: Infinity } },
  });
  const saved = {
    latitude: 26.91,
    longitude: 75.78,
    city: 'Test',
    updatedAt: Date.now(),
  };
  usePrayerLocationStore.setState({ saved });
  (savedPrayerWindow as jest.Mock).mockReturnValue({ today: winter });
  const query = prayerDayQuery(
    { lat: 26.91, lon: 75.78 },
    '24-12-2026',
    getPrayerCalculation(),
  );
  const sky = () => useSkyNight.getState();
  const original = AppState.currentState;
  let change!: (s: 'active' | 'background') => void;
  const sub = jest
    .spyOn(AppState, 'addEventListener')
    .mockImplementation((_, listener) => {
      change = state => {
        AppState.currentState = state;
        listener(state);
      };
      return { remove: jest.fn() };
    });
  AppState.currentState = 'active';
  let tree!: ReactTestRenderer;
  try {
    act(() => {
      tree = create(
        <QueryClientProvider client={client}>
          <SkyNightSync />
        </QueryClientProvider>,
      );
    });
    expect(sky().night).toBe(false);
    expect(sky().approximate).toBe(false);
    expect(client.getQueryCache().getAll()).toHaveLength(0);
    const snapshot = sky();
    act(() => jest.advanceTimersByTime(60_000));
    expect(sky()).toBe(snapshot);
    act(() => change('background'));
    act(() => jest.advanceTimersByTime(10 * 3600_000));
    expect(sky()).toBe(snapshot);
    act(() => change('active'));
    expect(sky().night).toBe(true);
    jest.setSystemTime(at(18, 40));
    act(() => {
      DeviceEventEmitter.emit('SazdaTimeZoneChanged');
    });
    expect(sky().night).toBe(true);
    act(() => {
      client.setQueryData(query.queryKey, summer);
    });
    expect(sky().night).toBe(false);
    expect(client.isFetching()).toBe(0);
    act(() => {
      usePrayerLocationStore.setState({
        saved: { ...saved, timezoneId: 'stale-zone' },
      });
    });
    expect(sky().approximate).toBe(true);
    act(() => {
      useThemeStore.setState({ preference: 'dark' });
    });
    const fixed = sky();
    act(() => jest.advanceTimersByTime(12 * 3600_000));
    expect(sky()).toBe(fixed);
  } finally {
    act(() => tree?.unmount());
    sub.mockRestore();
    AppState.currentState = original;
    useThemeStore.setState({ preference: 'auto' });
    usePrayerLocationStore.setState({ saved: null });
    client.clear();
    jest.useRealTimers();
  }
});

test('a simulated foreground day uses one timer and only wakes at planned changes', () => {
  jest.useFakeTimers().setSystemTime(at(0));
  const spy = jest.spyOn(globalThis, 'setTimeout');
  const app = jest
    .spyOn(AppState, 'addEventListener')
    .mockReturnValue({ remove: jest.fn() });
  const client = new QueryClient();
  const original = AppState.currentState;
  AppState.currentState = 'active';
  usePrayerLocationStore.setState({
    saved: {
      latitude: 26.91,
      longitude: 75.78,
      city: 'Test',
      updatedAt: Date.now(),
    },
  });
  (savedPrayerWindow as jest.Mock).mockReturnValue({ today: winter });
  let tree!: ReactTestRenderer;
  try {
    act(() => {
      tree = create(
        <QueryClientProvider client={client}>
          <SkyNightSync />
        </QueryClientProvider>,
      );
    });
    spy.mockClear();
    act(() => {
      jest.advanceTimersByTime(86400_000);
    });
    const timers = spy.mock.calls.filter(([, delay]) => Number(delay) >= 1000);
    expect(timers.length).toBeLessThan(110);
    expect(
      Math.min(...timers.map(([, delay]) => Number(delay))),
    ).toBeGreaterThan(60_000);
    expect(useSkyNight.getState().solar?.phase).toBe('Deep night');
    expect(jest.getTimerCount()).toBe(1);
    expect(timers).toHaveLength(99);
  } finally {
    act(() => tree?.unmount());
    spy.mockRestore();
    app.mockRestore();
    AppState.currentState = original;
    client.clear();
    usePrayerLocationStore.setState({ saved: null });
    jest.useRealTimers();
  }
});
