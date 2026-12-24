import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { WelcomeContextNotificationScheduler } from '../../src/components/organisms/WelcomeContextNotificationScheduler';
import { useAdhanSettingsStore } from '../../src/store/adhanSettingsStore';
import { useWelcomeNotificationStore } from '../../src/store/welcomeNotificationStore';
import {
  getPrayerCalculation,
  usePrayerLocationStore,
} from '../../src/store/prayerLocationStore';
import { prayerDayQuery } from '../../src/services/prayerTimesApi';
import { displayWelcomeContextNotification } from '../../src/services/notifications/prayerReminders';

jest.mock('../../src/services/notifications/prayerReminders', () => ({
  displayWelcomeContextNotification: jest.fn(async () => {}),
}));

test('a pending welcome uses the current day after an idle midnight without polling', async () => {
  jest.useFakeTimers().setSystemTime(new Date(2026, 11, 23, 20));
  const client = new QueryClient({
    defaultOptions: { queries: { gcTime: Infinity } },
  });
  const coords = { lat: 25, lon: 75 };
  usePrayerLocationStore.setState({
    saved: { latitude: 25, longitude: 75, city: 'Test', updatedAt: Date.now() },
  });
  const day = {
    Fajr: '05:40',
    Sunrise: '07:00',
    Dhuhr: '12:30',
    Asr: '16:00',
    Sunset: '17:40',
    Maghrib: '17:44',
    Isha: '19:10',
  };
  let tree!: ReactTestRenderer;
  try {
    act(() => {
      tree = create(
        <QueryClientProvider client={client}>
          <WelcomeContextNotificationScheduler />
        </QueryClientProvider>,
      );
    });
    expect(client.isFetching()).toBe(0);
    expect(jest.getTimerCount()).toBe(0);
    jest.advanceTimersByTime(16 * 3600_000);
    for (const key of ['24-12-2026', '25-12-2026']) {
      client.setQueryData(
        prayerDayQuery(coords, key, getPrayerCalculation()).queryKey,
        day,
      );
    }
    await act(async () => {
      useAdhanSettingsStore.getState().setMasterEnabled(true);
    });
    await act(async () => {
      await jest.advanceTimersByTimeAsync(11_000);
    });
    expect(displayWelcomeContextNotification).toHaveBeenCalledTimes(1);
    expect(
      useWelcomeNotificationStore.getState().hasSentWelcomeContextNotification,
    ).toBe(true);
  } finally {
    act(() => tree?.unmount());
    client.clear();
    jest.useRealTimers();
  }
});
