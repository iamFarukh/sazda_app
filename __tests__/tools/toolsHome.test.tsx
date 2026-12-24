import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { MotionPressable } from '../../src/components/atoms/MotionPressable';
import { ToolsHomeScreen } from '../../src/screens/tools/ToolsHomeScreen';
import { useTasbeehStore } from '../../src/store/tasbeehStore';
import { usePrayerTrackerStore } from '../../src/store/prayerTrackerStore';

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
  useNavigation: () => ({ navigate: mockNavigate }),
  useScrollToTop: jest.fn(),
  useFocusEffect: require('react').useEffect,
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
jest.mock('@tanstack/react-query', () => ({ useQuery: () => ({}) }));
jest.mock('../../src/hooks/useLocalDay', () => ({
  useLocalDay: () => '23-12-2026',
}));
jest.mock('../../src/components/atoms/FocusedStatusBar', () => ({
  FocusedStatusBar: () => null,
}));
jest.mock('../../src/components/atoms/MotionPressable', () => ({
  MotionPressable: 'Button',
}));
jest.mock('../../src/theme/useThemePalette', () => ({
  useThemePalette: () => ({ scheme: 'light' }),
}));
jest.mock('../../src/screens/tools/TasbeehArt', () => ({
  TasbeehArt: 'Strand',
}));
jest.mock('lucide-react-native', () => ({
  ArrowRight: 'Arrow',
  BookOpenText: 'Book',
  CalendarDays: 'Calendar',
  Check: 'Check',
  ChevronRight: 'Chevron',
  HandCoins: 'Coins',
  ListChecks: 'Checks',
  CircleDotDashed: 'Beads',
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
    tree = create(<ToolsHomeScreen />);
  });
  return tree.root.findAllByType(MotionPressable);
}
afterEach(() => {
  act(() => tree.unmount());
});
test('Tools gives each tool one destination and leaves Qibla and Profile to their own tabs', () => {
  const [title, ...actions] = render();
  expect(title.props.accessibilityLabel).toBe('Tools, back to top');
  expect(actions.map(button => button.props.accessibilityLabel)).not.toContain(
    'Profile',
  );
  actions.forEach(button => button.props.onPress());
  expect(mockNavigate.mock.calls).toEqual([
    ['Tasbeeh'],
    ['PrayerTracker'],
    ['DailyDuas'],
    ['HijriCalendar'],
    ['ZakatHome'],
  ]);
});
test('Tools lists the tracker as a tool without repeating prayer times or the daily verse', () => {
  usePrayerTrackerStore.setState({
    byDay: { '2026-12-23': { Fajr: 'prayed', Dhuhr: 'prayed', Asr: 'missed' } },
  });
  const [, , tracker] = render();
  expect(tracker.props.accessibilityLabel).toBe(
    'Prayer tracker. 2 of 5 prayed today',
  );
  const text = tree.root
    .findAll(node => typeof node.props.children === 'string')
    .map(node => node.props.children)
    .join(' ');
  expect(text).not.toMatch(/left|Daily wisdom|Loading prayer times/);
});
test('large text keeps the count visible as a traditional phase changes and a custom goal is selected', () => {
  useTasbeehStore.setState({
    goalMode: 'traditional33',
    phaseIndex: 0,
    currentCount: 32,
  });
  const [, counter] = render(1.5);
  expect(
    tree.root.findAll(node => (node.type as string) === 'Strand'),
  ).toHaveLength(0);
  expect(counter.props.accessibilityLabel).toContain(
    'SubhanAllah. 32 of 33. Continue',
  );
  act(() => useTasbeehStore.getState().tap());
  expect(counter.props.accessibilityLabel).toContain(
    'Alhamdulillah. 0 of 33. Continue',
  );
  act(() => useTasbeehStore.getState().applyCustomGoal(9999));
  expect(counter.props.accessibilityLabel).toContain(
    'SubhanAllah. 0 of 9999. Start dhikr',
  );
  act(() => useTasbeehStore.getState().chooseDhikr('hawqala'));
  expect(counter.props.accessibilityLabel).toContain(
    'La hawla wa la quwwata illa billah. 0 of 9999. Start dhikr',
  );
  expect(
    tree.root.findAll(node => node.children.includes('9999')).length,
  ).toBeGreaterThan(0);
});
