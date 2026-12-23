import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { dayjs } from '../../src/utils/dayjs';
import { MotionPressable } from '../../src/components/atoms/MotionPressable';
import { PrayerAction } from '../../src/screens/home/PrayerAction';
import { ReadingResume } from '../../src/screens/home/ReadingResume';
import { usePrayerTrackerStore } from '../../src/store/prayerTrackerStore';
import { useMushafReaderStore } from '../../src/store/mushafReaderStore';
import { useQuranProgressStore } from '../../src/store/quranProgressStore';

const mockNavigate = jest.fn();
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ getParent: () => ({ navigate: mockNavigate }) }),
}));
jest.mock('../../src/services/firebase/userDocument', () => ({}));
jest.mock('../../src/services/firebase/prayerTrackerCloudSync', () => ({
  schedulePrayerCloudSync: jest.fn(),
}));
jest.mock('../../src/services/quran/catalog', () => ({
  cachedCatalog: () => [
    { number: 1, englishName: 'Al-Fatihah' },
    { number: 2, englishName: 'Al-Baqarah' },
  ],
}));
jest.mock('../../src/screens/home/homeTheme', () => ({
  useHomeTheme: () => ({}),
  sanctuary: {},
}));
jest.mock('../../src/utils/appHaptics', () => ({
  hapticLight: jest.fn(),
  hapticSuccess: jest.fn(),
}));
jest.mock('lucide-react-native', () => ({
  Circle: 'Circle',
  CircleCheck: 'CircleCheck',
  ChevronRight: 'ChevronRight',
}));
jest.mock('react-native-svg', () => ({
  __esModule: true,
  default: 'Svg',
  Circle: 'Circle',
  G: 'G',
  Path: 'Path',
  Rect: 'Rect',
  LinearGradient: 'LinearGradient',
  Stop: 'Stop',
  Defs: 'Defs',
}));
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  default: {
    View: 'AnimatedView',
    createAnimatedComponent: () => 'AnimatedPressable',
  },
  useReducedMotion: () => true,
  useSharedValue: (value: number) => ({ value }),
  useAnimatedStyle: () => ({}),
}));

let tree: ReactTestRenderer;
const tracker = jest.fn();
const today = '2026-04-11';
beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers();
  jest.setSystemTime(new Date(2026, 3, 11, 18, 30));
  useMushafReaderStore.setState(useMushafReaderStore.getInitialState());
  useQuranProgressStore.setState(useQuranProgressStore.getInitialState());
  usePrayerTrackerStore.setState(usePrayerTrackerStore.getInitialState());
});
afterEach(() => {
  act(() => tree?.unmount());
  jest.useRealTimers();
});
function renderAction(node: React.ReactElement) {
  act(() => {
    tree = create(node);
  });
}
const control = () => tree.root.findByType(MotionPressable).props;
function tap() {
  act(() => control().onPress());
}
const mark = () =>
  renderAction(
    <PrayerAction prayer="Maghrib" dateKey={today} onTracker={tracker} />,
  );

test('the prayer shortcut uses the existing daily log and supports undo', () => {
  mark();
  expect(control().accessibilityLabel).toBe('Mark Maghrib as prayed');
  tap();
  expect(usePrayerTrackerStore.getState().byDay[today]).toEqual({
    Maghrib: 'prayed',
  });
  expect(control().accessibilityLabel).toContain('Undo');
  tap();
  expect(usePrayerTrackerStore.getState().byDay[today]).toBeUndefined();
  expect(tracker).not.toHaveBeenCalled();
});
test('a previously missed prayer is reviewed in the tracker without overwriting it', () => {
  usePrayerTrackerStore.getState().markPrayer(today, 'Maghrib', 'missed');
  mark();
  tap();
  expect(tracker).toHaveBeenCalled();
  expect(usePrayerTrackerStore.getState().byDay[today].Maghrib).toBe('missed');
});
test('an open screen cannot log yesterday’s prayer after local midnight', () => {
  mark();
  jest.setSystemTime(dayjs().add(1, 'day').valueOf());
  tap();
  expect(usePrayerTrackerStore.getState().byDay).toEqual({});
  expect(tracker).toHaveBeenCalled();
});
test('a new reader starts at Al-Fatihah with no invented progress', () => {
  renderAction(<ReadingResume />);
  expect(control().accessibilityLabel).toContain('Open Quran');
  tap();
  expect(mockNavigate).toHaveBeenCalledWith('QuranTab', {
    initial: false,
    screen: 'SurahReader',
    params: { surahNumber: 1, ayahNumber: 1 },
  });
});
test('continue reading follows the most recent reading mode and location', () => {
  renderAction(<ReadingResume />);
  act(() => {
    useQuranProgressStore.getState().setLastRead(2, 152);
  });
  expect(control().accessibilityLabel).toContain('Al-Baqarah');
  tap();
  expect(mockNavigate).toHaveBeenLastCalledWith('QuranTab', {
    initial: false,
    screen: 'SurahReader',
    params: { surahNumber: 2, ayahNumber: 152 },
  });
  act(() => {
    jest.advanceTimersByTime(100);
    useMushafReaderStore.getState().setLastReadPage(38);
  });
  tap();
  expect(mockNavigate).toHaveBeenLastCalledWith('QuranTab', {
    initial: false,
    screen: 'MushafReader',
    params: { initialPage: 38 },
  });
  act(() => {
    jest.advanceTimersByTime(100);
    useQuranProgressStore.getState().setLastRead(2, 153);
  });
  expect(control().accessibilityLabel).toContain('Ayah 153');
});

test('before Fajr the explicit previous Isha action logs and undoes yesterday only', () => {
  jest.setSystemTime(new Date(2026, 3, 12, 0, 1));
  const fajr = new Date(2026, 3, 12, 5, 10).getTime();
  renderAction(
    <PrayerAction
      prayer="Isha"
      dateKey={today}
      onTracker={tracker}
      previousIshaUntil={fajr}
    />,
  );
  expect(control().accessibilityLabel).toBe('Log last night’s Isha');
  tap();
  expect(usePrayerTrackerStore.getState().byDay).toEqual({
    [today]: { Isha: 'prayed' },
  });
  tap();
  expect(usePrayerTrackerStore.getState().byDay).toEqual({});
  jest.setSystemTime(fajr);
  tap();
  expect(tracker).toHaveBeenCalledTimes(1);
  expect(usePrayerTrackerStore.getState().byDay).toEqual({});
});
