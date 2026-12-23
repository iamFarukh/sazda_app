import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { SazdaBottomTabBar } from '../../src/components/organisms/BottomTabBar/SazdaBottomTabBar';
import { hapticLight } from '../../src/utils/appHaptics';

jest.mock('../../src/theme/useThemePalette', () => ({
  useThemePalette: () => ({ scheme: 'light', colors: { surface: 'white' } }),
}));
jest.mock('../../src/utils/appHaptics', () => ({ hapticLight: jest.fn() }));
jest.mock('@sbaiahmed1/react-native-blur', () => ({
  LiquidGlassView: 'Glass',
}));
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  default: { View: 'AnimatedView' },
  useReducedMotion: () => true,
  useSharedValue: (value: number) => ({ value }),
  useAnimatedStyle: () => ({}),
}));
jest.mock('lucide-react-native', () => ({
  House: 'HomeIcon',
  BookOpen: 'QuranIcon',
  LayoutGrid: 'ToolsIcon',
  Compass: 'QiblaIcon',
  UserRound: 'ProfileIcon',
}));

const titles = ['Home', 'Quran', 'Tools', 'Qibla', 'Profile'];
const routes = titles.map(title => ({
  key: title + '-key',
  name: title + 'Tab',
}));
const emit = jest.fn();
const dispatch = jest.fn();
let tree: ReactTestRenderer;

beforeEach(() => {
  jest.clearAllMocks();
  emit.mockReturnValue({ defaultPrevented: false });
  const props = {
    state: { key: 'main', routes, index: 0 },
    descriptors: Object.fromEntries(
      routes.map(({ key }, i) => [key, { options: { title: titles[i] } }]),
    ),
    navigation: { emit, dispatch },
    insets: { top: 0, bottom: 24, left: 0, right: 0 },
  } as unknown as BottomTabBarProps;
  act(() => {
    tree = create(<SazdaBottomTabBar {...props} />);
  });
});
afterEach(() => {
  act(() => tree.unmount());
});
const tabs = () =>
  tree.root.findAll(
    node =>
      node.props.accessibilityRole === 'tab' &&
      typeof node.props.onPress === 'function',
    { deep: false },
  );

test('five labeled tabs expose their selection and reselect Home without pushing a route', () => {
  expect(tabs().map(t => t.props.accessibilityLabel)).toEqual(titles);
  expect(tabs().map(t => t.props.accessibilityState.selected)).toEqual([
    true,
    false,
    false,
    false,
    false,
  ]);
  tabs()[0].props.onPress();
  expect(emit).toHaveBeenCalledWith({
    type: 'tabPress',
    target: 'Home-key',
    canPreventDefault: true,
  });
  expect(dispatch).not.toHaveBeenCalled();
});

test('pressing a destination switches tabs once and gives one haptic cue', () => {
  tabs()[3].props.onPress();
  expect(dispatch).toHaveBeenCalledWith(
    expect.objectContaining({
      type: 'NAVIGATE',
      target: 'main',
      payload: expect.objectContaining({ name: 'QiblaTab' }),
    }),
  );
  expect(dispatch).toHaveBeenCalledTimes(1);
  expect(hapticLight).toHaveBeenCalledTimes(1);
});

test('cancelled navigation and long presses leave the current screen in place', () => {
  emit.mockReturnValueOnce({ defaultPrevented: true });
  tabs()[1].props.onPress();
  tabs()[2].props.onLongPress();
  expect(emit).toHaveBeenLastCalledWith({
    type: 'tabLongPress',
    target: 'Tools-key',
  });
  expect(dispatch).not.toHaveBeenCalled();
  expect(hapticLight).not.toHaveBeenCalled();
});
