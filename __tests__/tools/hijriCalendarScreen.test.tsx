import React from 'react';
import { AppState } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { HijriCalendarScreen } from '../../src/screens/tools/HijriCalendarScreen';
import { useHijriStore } from '../../src/store/hijriStore';

const mockBack = jest.fn();
const mockRetry = jest.fn();
const mockTiming = jest.fn((value: number) => value);
let mockReduced = false;
type Pan = {
  onActivate: () => void;
  onUpdate: (event: { translationX: number }) => void;
  onDeactivate: (event: { velocityX: number; canceled: boolean }) => void;
};
let mockPan: Pan;
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ goBack: mockBack }),
  useFocusEffect: require('react').useEffect,
}));
jest.mock('@react-navigation/bottom-tabs', () => ({
  BottomTabBarHeightContext: require('react').createContext(undefined),
}));
jest.mock('@tanstack/react-query', () => ({
  useQuery: () => ({ isError: true, refetch: mockRetry }),
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 28, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('react-native-gesture-handler', () => ({
  GestureDetector: ({ children }: { children: React.ReactNode }) => children,
  usePanGesture: (pan: Pan) => {
    mockPan = pan;
    return {};
  },
}));
jest.mock('react-native-worklets', () => ({
  scheduleOnRN: (fn: (...args: unknown[]) => void, ...args: unknown[]) =>
    fn(...args),
}));
jest.mock('../../src/screens/tools/LunarMoon', () => ({ LunarMoon: 'Moon' }));
jest.mock('../../src/utils/appHaptics', () => ({ hapticLight: jest.fn() }));
jest.mock('../../src/components/atoms/MotionPressable', () => ({
  MotionPressable: 'Button',
}));
jest.mock('../../src/components/atoms/FocusedStatusBar', () => ({
  FocusedStatusBar: () => null,
}));
jest.mock('../../src/theme/useThemePalette', () => ({
  useThemePalette: () => ({ scheme: 'dark' }),
}));
jest.mock('lucide-react-native', () => ({
  ArrowLeft: 'Back',
  ChevronLeft: 'Previous',
  ChevronRight: 'Next',
}));
jest.mock('react-native-reanimated', () => {
  const RN = require('react-native');
  return {
    __esModule: true,
    default: { View: RN.View, Text: RN.Text, ScrollView: RN.ScrollView },
    Easing: { bezier: () => (t: number) => t },
    cancelAnimation: () => {},
    interpolateColor: (_: number, __: number[], colors: string[]) => colors[1],
    useAnimatedRef: () => require('react').useRef(null),
    useAnimatedScrollHandler: () => undefined,
    useSharedValue: (value: number) =>
      require('react').useRef({ value }).current,
    useAnimatedStyle: (style: () => object) => style(),
    withTiming: (value: number) => mockTiming(value),
    withSpring: (value: number) => mockTiming(value),
    withDelay: (_: number, value: number) => value,
    useReducedMotion: () => mockReduced,
  };
});

let tree: ReactTestRenderer;
const originalState = AppState.currentState;
function render(date = new Date(2026, 11, 24, 12)) {
  jest.useFakeTimers({ now: date });
  AppState.currentState = 'active';
  act(() => {
    tree = create(<HijriCalendarScreen />);
  });
}
function press(label: string) {
  tree.root
    .find(
      n => String(n.type) === 'Button' && n.props.accessibilityLabel === label,
    )
    .props.onPress();
}
const days = () =>
  tree.root
    .find(n => n.props.testID === 'current-month' && typeof n.type === 'string')
    .findAll(
      n =>
        n.props.accessibilityRole === 'button' &&
        typeof n.props.onPress === 'function',
    );
const selection = () =>
  days()
    .filter(n => n.props.accessibilityState.selected)
    .map(n => n.props.accessibilityLabel);
const text = () =>
  tree.root
    .findAll(n => typeof n.props.children === 'string')
    .map(n => n.props.children);
afterEach(() => {
  act(() => tree.unmount());
  AppState.currentState = originalState;
  jest.useRealTimers();
  mockReduced = false;
  useHijriStore.setState({ offset: 0 });
  jest.clearAllMocks();
});

test('offline selection, rapid month changes, event selection, Today and Back', () => {
  render();
  expect(selection()).toEqual([
    'Today, 15 Rajab 1448 AH, Thursday, 24 December 2026',
  ]);
  act(() => days()[29].props.onPress());
  expect(selection()).toEqual(['30 Rajab 1448 AH, Friday, 8 January 2027']);
  act(() => {
    press('Next Hijri month');
    press('Next Hijri month');
    press('Next Hijri month');
    press('Previous Hijri month');
  });
  expect(days()).toHaveLength(29);
  // Both neighbours stay mounted beside the visible month.
  expect(
    tree.root.findAll(
      n => n.props.accessibilityElementsHidden === true && typeof n.type === 'string',
    ),
  ).toHaveLength(4);
  // The browsed day number carries over, clamped to the shorter month.
  expect(selection()[0]).toContain('29 Ramadan 1448');
  expect(mockTiming).toHaveBeenCalled();
  act(() => press('1 Ramadan, 8 February 2027, Start of Ramadan'));
  expect(selection()).toEqual([
    '1 Ramadan 1448 AH, Monday, 8 February 2027, Start of Ramadan',
  ]);
  act(() => press('Retry loading events'));
  expect(mockRetry).toHaveBeenCalledTimes(1);
  act(() => press('Go to today'));
  expect(selection()[0]).toContain('Today, 15 Rajab');
  act(() => press('Go back'));
  expect(mockBack).toHaveBeenCalledTimes(1);
});

test('day selection keeps cells mounted and the active adjustment keeps the selection', () => {
  render();
  const cell = days()[5];
  act(() => cell.props.onPress());
  expect(days()[5]).toBe(cell);
  expect(selection()[0]).toContain('6 Rajab');
  act(() => press('Months start with Umm al-Qura'));
  expect(selection()[0]).toContain('6 Rajab');
});

test('cancelled swipes settle back and quick reversals reuse the active month', () => {
  render();
  const cell = days()[14];
  const swipe = (dx: number, canceled = false) =>
    act(() => {
      mockPan.onActivate();
      mockPan.onUpdate({ translationX: dx });
      mockPan.onDeactivate({ velocityX: 8 * dx, canceled });
    });
  swipe(-900, true);
  expect(selection()[0]).toContain('15 Rajab');
  swipe(-900);
  expect(selection()[0]).toContain('15 Sha’ban');
  swipe(900);
  expect(selection()[0]).toContain('15 Rajab');
  expect(days()[14]).toBe(cell);
});

test('the hero names the phase, Arabic date and the white days', () => {
  render();
  expect(text()).toEqual(expect.arrayContaining(['15 Rajab']));
  expect(
    tree.root.find(n => n.props.accessibilityLiveRegion === 'polite').props
      .accessibilityLabel,
  ).toBe(
    '15 Rajab 1448 AH, Thursday, 24 December 2026, Full moon, Ayyam al-Bid · a sunnah fast',
  );
});

test('coming up jumps ahead and a local sighting shifts every date', () => {
  render();
  act(() => press('Start of Ramadan, in 46 days, Mon, 8 Feb'));
  expect(selection()[0]).toContain('1 Ramadan 1448 AH, Monday, 8 February');
  act(() => press('Months start a day later'));
  expect(useHijriStore.getState().offset).toBe(-1);
  expect(selection()[0]).toContain('Today, 14 Rajab 1448 AH, Thursday');
  act(() => press('Start of Ramadan, in 47 days, Tue, 9 Feb'));
  expect(selection()[0]).toContain('1 Ramadan 1448 AH, Tuesday, 9 February');
});

test('rolls over at local midnight across a Hijri year without motion', () => {
  mockReduced = true;
  render(new Date(2026, 5, 15, 23, 59, 59));
  expect(selection()[0]).toContain('29 Dhul Hijjah 1447');
  act(() => {
    jest.advanceTimersByTime(1000);
  });
  expect(selection()[0]).toContain('Today, 1 Muharram 1448');
  act(() => press('Next Hijri month'));
  expect(mockTiming).not.toHaveBeenCalled();
});

test('midnight does not reset a browsed month', () => {
  render(new Date(2026, 11, 24, 23, 59, 59));
  act(() => press('Previous Hijri month'));
  act(() => {
    jest.advanceTimersByTime(1000);
  });
  expect(selection()[0]).toContain('15 Jumada al-Thani');
  act(() => press('Go to today'));
  expect(selection()[0]).toContain('Today, 16 Rajab');
});
