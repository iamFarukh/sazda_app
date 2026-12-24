import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { SazdaBottomTabBar } from '../../src/components/organisms/BottomTabBar/SazdaBottomTabBar';
import { hapticLight } from '../../src/utils/appHaptics';

jest.mock('../../src/theme/useThemePalette', () => ({
  useThemePalette: () => ({ scheme: 'light', colors: { surface: 'white' } }),
}));
jest.mock('../../src/utils/appHaptics', () => ({ hapticLight: jest.fn() }));
jest.mock('react-native-gesture-handler', () => ({
  GestureDetector: 'GestureDetector',
  useLongPressGesture: (config: object) => config,
}));
jest.mock('@sbaiahmed1/react-native-blur', () => ({
  LiquidGlassView: 'Glass',
}));
jest.mock('react-native-worklets', () => {
  const invoke = (fn: (...args: unknown[]) => void, ...args: unknown[]) =>
    fn(...args);
  return { scheduleOnRN: invoke, scheduleOnUI: invoke };
});
let mockHold: ((done: boolean) => void) | undefined;
let mockReduced = false;
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  default: { View: 'AnimatedView', Text: 'Text' },
  useReducedMotion: () => mockReduced,
  ReduceMotion: { Never: 'never' },
  withSpring: (v: number) => v,
  withTiming: (v: number, _: object, done?: (ok: boolean) => void) => {
    if (done) mockHold = done;
    return v;
  },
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
const getState = jest.fn();
let tree: ReactTestRenderer;

beforeEach(() => {
  mockHold = undefined;
  jest.clearAllMocks();
  emit.mockReturnValue({ defaultPrevented: false });
  getState.mockReturnValue({ key: 'main', routes, index: 0 });
  const props = {
    state: { key: 'main', routes, index: 0 },
    descriptors: Object.fromEntries(
      routes.map(({ key }, i) => [key, { options: { title: titles[i] } }]),
    ),
    navigation: { emit, dispatch, getState },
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

test('a quick tap back to Home wins even before the selected icon re-renders', () => {
  tabs()[1].props.onPress();
  getState.mockReturnValue({ key: 'main', routes, index: 1 });
  tabs()[0].props.onPress();
  expect(dispatch.mock.calls.map(([action]) => action.payload.name)).toEqual([
    'QuranTab',
    'HomeTab',
  ]);
});

function begin(x: number) {
  const detector = tree.root.find(node => !!node.props.gesture);
  const g = detector.props.gesture;
  detector
    .find(node => !!node.props.onLayout)
    .props.onLayout({ nativeEvent: { layout: { width: 350 } } });
  g.onActivate({ x });
  return {
    drag: (to: number) => g.onTouchesMove({ changedTouches: [{ x: to }] }),
    up: (to: number, canceled = false, y = 22) =>
      g.onFinalize({ x: to, y, canceled }),
  };
}

test('a hold previews several tabs, reverses and commits only the last slot', () => {
  const finger = begin(35);
  mockHold!(true);
  expect(emit).toHaveBeenCalledWith({
    type: 'tabLongPress',
    target: 'Home-key',
  });
  finger.drag(108);
  finger.drag(240);
  finger.drag(315);
  finger.drag(170);
  expect(dispatch).not.toHaveBeenCalled();
  expect(hapticLight).toHaveBeenCalled();
  finger.up(170);
  expect(dispatch).toHaveBeenCalledTimes(1);
  expect(dispatch.mock.calls[0][0].payload.name).toBe('ToolsTab');
});
test('no dispatch on interruption, leaving the bar, reversing to origin or veto', () => {
  begin(35).up(220, true);
  begin(35).up(110, false, -50);
  const g = begin(35);
  g.drag(312);
  g.drag(30);
  g.up(30);
  expect(emit).not.toHaveBeenCalled();
  emit.mockReturnValueOnce({ defaultPrevented: true });
  begin(95).up(95);
  expect(dispatch).not.toHaveBeenCalled();
});
test('the native touch and Pressable cannot dispatch the same tap twice', () => {
  begin(110).up(110);
  tabs()[1].props.onPress({ nativeEvent: { touches: [] } });
  expect(dispatch).toHaveBeenCalledTimes(1);
});
describe('reduced motion', () => {
  beforeAll(() => {
    mockReduced = true;
  });
  afterAll(() => {
    mockReduced = false;
  });
  test('slide selection remains available without animation', () => {
    const finger = begin(110);
    finger.drag(315);
    finger.up(315);
    expect(dispatch.mock.calls[0][0].payload.name).toBe('ProfileTab');
  });
});

test('slot geometry clamps the ends, mirrors in RTL and resists boundary noise', () => {
  const {
    dockPosition,
    dockSlot,
  } = require('../../src/components/organisms/BottomTabBar/useDockGesture');
  for (const width of [272, 350, 550]) {
    expect(dockPosition(-20, width, 5, false)).toBe(0);
    expect(dockPosition(width + 1, width, 5, false)).toBe(4);
    expect(dockPosition(width / 10, width, 5, true)).toBe(4);
    expect(dockPosition(width / 2, width, 5, true)).toBe(2);
  }
  expect(dockSlot(2.52, 2)).toBe(2);
  expect(dockSlot(2.49, 3)).toBe(3);
  expect(dockSlot(2.61, 2)).toBe(3);
});
