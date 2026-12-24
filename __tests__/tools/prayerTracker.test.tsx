import React from 'react';

import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { PrayerTrackerScreen } from '../../src/screens/tools/PrayerTrackerScreen';
import { usePrayerTrackerStore } from '../../src/store/prayerTrackerStore';
import { AppAlert } from '../../src/components/organisms/AppAlert/AppAlert';
import { getNextSalahFromTodayTimings } from '../../src/utils/prayerNextFromTimings';
import { computePrayerHeroState } from '../../src/utils/prayerSchedule';
import {
  computeStreak,
  statsForLastNDays,
} from '../../src/utils/prayerTrackerStats';

const mockBack = jest.fn();
const mockPrayerTimes = jest.fn();
jest.mock('../../src/hooks/usePrayerTimesHome', () => ({
  usePrayerTimesHome: () => mockPrayerTimes(),
}));
jest.mock('../../src/store/authStore', () => ({ useAuthStore: () => null }));
jest.mock('../../src/hooks/useAfterFirstFrame', () => ({
  useAfterFirstFrame: () => true,
}));
jest.mock('../../src/services/firebase/prayerTrackerCloudSync', () => ({
  setPrayerSyncUser: jest.fn(),
  schedulePrayerCloudSync: jest.fn(),
}));
jest.mock('../../src/components/organisms/AppAlert/AppAlert', () => ({
  AppAlert: { show: jest.fn() },
}));
jest.mock(
  '../../src/components/molecules/MonthCalendarModal/MonthCalendarModal',
  () => ({ MonthCalendarModal: 'Calendar' }),
);
jest.mock('../../src/components/atoms/FocusedStatusBar', () => ({
  FocusedStatusBar: () => null,
}));
jest.mock('../../src/screens/home/homeTheme', () => ({
  sanctuary: {},
  useHomeTheme: () => ({}),
}));
jest.mock('../../src/screens/tools/TrackerSky', () => ({
  TrackerSky: () => null,
}));
jest.mock('../../src/utils/appHaptics', () => ({
  hapticSuccess: jest.fn(),
  hapticLight: jest.fn(),
}));
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ goBack: mockBack, addListener: () => () => {} }),
  useFocusEffect: (cb: () => void) => require('react').useEffect(cb, [cb]),
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, left: 0, right: 0 }),
}));
jest.mock(
  'lucide-react-native',
  () => new Proxy({}, { get: (_, key) => String(key) }),
);
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  default: { View: 'AnimatedView' },
  useSharedValue: (value: number) => require('react').useRef({ value }).current,
  useReducedMotion: () => true,
  useAnimatedStyle: () => ({}),
}));

const timings = {
  Fajr: '05:04',
  Sunrise: '06:30',
  Dhuhr: '12:00',
  Asr: '15:40',
  Maghrib: '18:10',
  Sunset: '18:10',
  Isha: '19:31',
};
const tomorrow = { ...timings, Fajr: '05:07' };
const today = '2026-04-11';
const yesterday = '2026-04-10';
const store = usePrayerTrackerStore;
let tree: ReactTestRenderer;
function render(hour: number, minute = 0, offline = false, day = 11) {
  const now = new Date(2026, 3, day, hour, minute);
  jest.setSystemTime(now);
  const hero = computePrayerHeroState(now, timings, tomorrow, timings);
  mockPrayerTimes.mockReturnValue({
    clockTime: now.getTime(),
    todayTimings: offline ? null : timings,
    tomorrowTimings: offline ? null : tomorrow,
    hero: offline ? null : hero,
    nowBeforeFajr: !offline && hero.currentPeriod === 'Night',
  });
  act(() => {
    tree = create(<PrayerTrackerScreen />);
  });
}
function button(label: string) {
  return tree.root
    .findAll(b => typeof b.props.onPress === 'function')
    .find(b => b.props.accessibilityLabel === label);
}
function tap(label: string) {
  act(() => button(label)!.props.onPress());
}
beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  store.setState(store.getInitialState());
});
afterEach(() => {
  act(() => tree?.unmount());
  jest.useRealTimers();
});

test('today permits started prayers, switches status and clears it without marking future prayers', () => {
  render(12);
  expect(button('Mark as prayed, Asr')).toBeUndefined();
  tap('Mark as prayed, Zohar');
  expect(store.getState().byDay[today]).toEqual({ Dhuhr: 'prayed' });
  tap('Mark as missed, Zohar');
  expect(store.getState().byDay[today]).toEqual({ Dhuhr: 'missed' });
  tap('Undo missed Zohar');
  expect(store.getState().byDay[today]).toBeUndefined();
  expect(store.getState().pending[today].marks.Dhuhr).toBe('clear');
  tap('Back');
  expect(mockBack).toHaveBeenCalledTimes(1);
});
test('before Fajr, last night’s Isha belongs to yesterday', () => {
  render(4);
  expect(button('Mark as prayed, Fajr')).toBeUndefined();
  tap('Review last night’s Isha');
  tap('Mark as prayed, Isha');
  expect(store.getState().byDay).toEqual({ [yesterday]: { Isha: 'prayed' } });
});
test('offline logging works without location and reset requires explicit confirmation on the selected day', () => {
  render(1, 0, true);
  tap('Mark as prayed, Isha');
  tap('Friday, 10 April 2026');
  tap('Mark as prayed, Fajr');
  tap('Reset day');
  expect(store.getState().byDay[yesterday]).toEqual({ Fajr: 'prayed' });
  const choices = jest.mocked(AppAlert.show).mock.calls[0][2]!;
  act(() => choices[1].onPress?.());
  expect(store.getState().byDay).toEqual({ [today]: { Isha: 'prayed' } });
  expect(store.getState().pending[yesterday].reset).toBe(true);
});
test('a stale press after midnight never writes to the old date', () => {
  render(23, 59);
  jest.setSystemTime(new Date(2026, 3, 12, 0, 0));
  tap('Mark as prayed, Isha');
  expect(store.getState().byDay).toEqual({});
});
test('after Isha uses the next day’s actual Fajr or omits the hint', () => {
  const now = new Date(2026, 3, 11, 20);
  expect(getNextSalahFromTodayTimings(now, timings, tomorrow)?.at).toEqual(
    new Date(2026, 3, 12, 5, 7),
  );
  expect(getNextSalahFromTodayTimings(now, timings, null)).toBeNull();
});
test('missed and unmarked stay separate and an unfinished today preserves yesterday’s streak', () => {
  const logs = {
    [yesterday]: {
      Fajr: 'prayed',
      Dhuhr: 'prayed',
      Asr: 'prayed',
      Maghrib: 'prayed',
      Isha: 'prayed',
    },
    [today]: { Fajr: 'missed' },
  } as const;
  expect(computeStreak(logs, today)).toBe(1);
  expect(statsForLastNDays(logs, today, 7)).toMatchObject({
    prayed: 5,
    missed: 1,
    pending: 29,
    perfectDays: 1,
  });
});
