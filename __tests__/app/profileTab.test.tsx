import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { MotionPressable } from '../../src/components/atoms/MotionPressable';
import { ProfileScreen } from '../../src/screens/profile/ProfileScreen';
import { useQuranProgressStore } from '../../src/store/quranProgressStore';
import { usePrayerTrackerStore } from '../../src/store/prayerTrackerStore';

const mockTab = jest.fn();
const mockNavigate = jest.fn();
let mockFontScale = 1;
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({
    width: 360,
    height: 800,
    fontScale: mockFontScale,
    scale: 3,
  }),
}));
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({
    navigate: mockNavigate,
    getParent: () => ({ navigate: mockTab }),
  }),
  useScrollToTop: jest.fn(),
  useFocusEffect: jest.fn(),
}));
jest.mock('react-native-reanimated', () => {
  const { ScrollView, Text, View } = require('react-native');
  return {
    __esModule: true,
    default: { ScrollView, Text, View },
    useSharedValue: (value: number) => ({ value }),
    useAnimatedStyle: (style: () => object) => style(),
    useAnimatedScrollHandler: (handler: unknown) => handler,
    useReducedMotion: () => true,
  };
});
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 30, left: 0, right: 0 }),
}));

jest.mock('../../src/components/atoms/FocusedStatusBar', () => ({
  FocusedStatusBar: () => null,
}));
jest.mock('../../src/components/atoms/MotionPressable', () => ({
  MotionPressable: 'Button',
}));
jest.mock('../../src/theme/useThemePalette', () => ({
  useThemePalette: () => ({ scheme: 'light', colors: { error: 'red' } }),
}));

jest.mock('../../src/store/authStore', () => ({
  useAuthStore: () => undefined,
}));
jest.mock('../../src/store/offlineQuranDownloadStore', () => ({
  useOfflineQuranDownloadStore: (select: (state: object) => unknown) =>
    select({ job: 'idle', surahsCompleted: 6, queue: [] }),
}));
jest.mock('../../src/screens/profile/ProfilePortrait', () => ({
  ProfilePortrait: 'Portrait',
}));
jest.mock('lucide-react-native', () => ({
  MoonStar: 'MoonStar',
  Settings: 'Settings',
  Check: 'Check',
  BookOpen: 'BookOpen',
  Bookmark: 'Bookmark',
  ChevronRight: 'Chevron',
  HardDriveDownload: 'Download',
  Bell: 'Bell',
  Languages: 'Languages',
  LogOut: 'LogOut',
  Moon: 'Moon',
  Smartphone: 'Smartphone',
  Sun: 'Sun',
  SunMoon: 'SunMoon',
  Volume2: 'Volume2',
}));
const mockAlert = jest.fn();
jest.mock('../../src/components/organisms/AppAlert/AppAlert', () => ({
  AppAlert: { show: (...args: unknown[]) => mockAlert(...args) },
}));
jest.mock('react-native-device-info', () => ({ getVersion: () => '1.0' }));
jest.mock('../../src/screens/onboarding/ReplayOnboardingButton', () => ({
  ReplayOnboardingButton: () => null,
}));
jest.mock('../../src/screens/quran/components/TranslationControl', () => ({
  TranslationOptionsSheet: () => null,
  editionNames: new Proxy({}, { get: () => 'Translation' }),
}));
jest.mock('../../src/services/firebase/tasbeehCloudSync', () => ({
  scheduleTasbeehCloudSync: jest.fn(),
}));
jest.mock('../../src/services/firebase/prayerTrackerCloudSync', () => ({
  schedulePrayerCloudSync: jest.fn(),
}));

let tree: ReactTestRenderer;

function render(scale = 1) {
  mockFontScale = scale;
  act(() => {
    tree = create(<ProfileScreen />);
  });
  return (prefix: string) =>
    tree.root
      .findAllByType(MotionPressable)
      .find(node => node.props.accessibilityLabel?.startsWith(prefix))!.props;
}
beforeEach(() => {
  jest.clearAllMocks();
  useQuranProgressStore.setState({ bookmarks: [], lastRead: null });
});
afterEach(() => {
  act(() => tree.unmount());
});

test('profile shortcuts open the dedicated destinations and report partial downloads', () => {
  const button = render();
  button('Offline Quran. 6 of 114').onPress();
  button('Adhan').onPress();
  button('Reminders and Ramadan').onPress();
  expect(mockNavigate.mock.calls).toEqual([
    ['OfflineQuran'],
    ['AdhanSettings'],
    ['NotificationPreferences'],
  ]);
  button('Bookmarks').onPress();
  button('Tasbeeh cycles').onPress();
  button('Day streak').onPress();
  expect(mockTab.mock.calls).toEqual([
    [
      'QuranTab',
      { screen: 'QuranHome', pop: true, params: { openBookmarks: true } },
    ],
    ['ToolsTab', { screen: 'Tasbeeh', initial: false }],
    ['ToolsTab', { screen: 'PrayerTracker', initial: false }],
  ]);
});
test('settings live on the profile instead of a separate screen', () => {
  const button = render();
  expect(
    tree.root
      .findAllByType(MotionPressable)
      .some(node => node.props.accessibilityLabel === 'Settings'),
  ).toBe(false);
  for (const label of ['Auto', 'Translation language', 'Sign out']) {
    expect(button(label)).toBeTruthy();
  }
  button('Sign out').onPress();
  expect(mockAlert).toHaveBeenCalledWith(
    'Sign out?',
    expect.any(String),
    expect.any(Array),
    { variant: 'confirmation' },
  );
});
test('profile keeps personal stats without repeating Home, Quran or the tracker', () => {
  jest.useFakeTimers().setSystemTime(new Date(2026, 11, 24, 9));
  try {
    const full = {
      Fajr: 'prayed',
      Dhuhr: 'prayed',
      Asr: 'prayed',
      Maghrib: 'prayed',
      Isha: 'prayed',
    } as const;
    usePrayerTrackerStore.setState({
      byDay: { '2026-12-23': full, '2026-12-22': full },
    });
    useQuranProgressStore.setState({
      lastRead: { surahNumber: 2, ayahNumber: 10, updatedAt: 30 },
    });
    const button = render(1.5);
    expect(button('Day streak').accessibilityLabel).toBe('Day streak, 2');
    const week = tree.root.findAll(n => n.props.accessible === true)
      .map(n => n.props.accessibilityLabel);
    expect(week).toContain('Wednesday, 23 December, 5 of 5 prayers logged');
    expect(week).toContain('Thursday, 24 December, 0 of 5 prayers logged');
    const labels = tree.root
      .findAllByType(MotionPressable)
      .map(node => String(node.props.accessibilityLabel));
    for (const repeated of [
      'Share featured dua',
      'Prayer tracker',
      'Continue reading',
      'Latest bookmark',
    ]) {
      expect(labels.some(label => label.startsWith(repeated))).toBe(false);
    }
  } finally {
    jest.useRealTimers();
  }
});
