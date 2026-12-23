import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { RootNavigator } from '../../src/navigation/RootNavigator';
import { AppTabs } from '../../src/navigation/AppTabs';
import { AuthStackNavigator } from '../../src/navigation/AuthStackNavigator';

let mockUnlocked = false;
let mockReduced = false;
const mockAnimate = jest.fn();

jest.mock('../../src/store/authStore', () => {
  const getState = () => ({ authReady: true, unlocked: mockUnlocked });
  return {
    useAuthStore: Object.assign((select: Function) => select(getState()), {
      getState,
    }),
    selectAppUnlocked: (state: { unlocked: boolean }) => state.unlocked,
  };
});
jest.mock('../../src/store/appStore', () => {
  const getState = () => ({ showSplash: false, onboardingExit: null });
  return {
    useAppStore: Object.assign((select: Function) => select(getState()), {
      getState,
    }),
    selectShowOnboarding: () => false,
  };
});
jest.mock('../../src/navigation/useAppNavigationTheme', () => ({
  useAppNavigationTheme: () => ({}),
}));
jest.mock('../../src/navigation/navigationRef', () => ({}));
jest.mock('../../src/navigation/AppTabs', () => ({ AppTabs: () => null }));
jest.mock('../../src/navigation/AuthStackNavigator', () => ({
  AuthStackNavigator: () => null,
}));
jest.mock('../../src/screens/onboarding/OnboardingScreen', () => ({}));
jest.mock('../../src/screens/home/homeTheme', () => ({ sanctuary: {} }));
jest.mock('react-native-bootsplash', () => ({ hide: jest.fn(async () => {}) }));
jest.mock('@react-navigation/native', () => ({
  NavigationContainer: 'NavigationContainer',
  NavigationIndependentTree: 'Independent',
}));
jest.mock('react-native-worklets', () => ({
  scheduleOnRN: (fn: Function) => fn(),
}));
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  default: { View: 'AnimatedView' },
  useSharedValue: (value: number) => require('react').useRef({ value }).current,
  useAnimatedStyle: () => ({}),
  useReducedMotion: () => mockReduced,
  withTiming: (...args: unknown[]) => mockAnimate(...args),
  cancelAnimation: jest.fn(),
  Easing: { linear: undefined },
}));

let tree: ReactTestRenderer;
const render = () =>
  act(() => {
    tree = create(<RootNavigator />);
  });
function unlock(value = true) {
  mockUnlocked = value;
  act(() => tree.update(<RootNavigator />));
}
const login = () => tree.root.findAllByType(AuthStackNavigator);
const home = () => tree.root.findAllByType(AppTabs);
const layout = () =>
  tree.root.find(n => typeof n.props.onLayout === 'function').props.onLayout;
beforeEach(() => {
  mockAnimate.mockClear();
  mockReduced = mockUnlocked = false;
});
afterEach(() => act(() => tree.unmount()));

it('keeps login behind the opening arch through Home layout, starts once and removes it on completion', () => {
  render();
  expect(home()).toHaveLength(0);
  unlock();
  expect(home()).toHaveLength(1);
  expect(login()).toHaveLength(1);
  const ready = layout();
  act(() => {
    ready();
    ready();
  });
  expect(mockAnimate).toHaveBeenCalledTimes(1);
  act(() => mockAnimate.mock.calls[0][2](true));
  expect(login()).toHaveLength(0);
  expect(home()).toHaveLength(1);
});

it('never replays the handoff on a restored session', () => {
  mockUnlocked = true;
  render();
  expect(login()).toHaveLength(0);
  expect(home()).toHaveLength(1);
  expect(mockAnimate).not.toHaveBeenCalled();
});

it('skips the overlay and wait with reduced motion', () => {
  mockReduced = true;
  render();
  unlock();
  expect(login()).toHaveLength(0);
  expect(home()).toHaveLength(1);
  expect(mockAnimate).not.toHaveBeenCalled();
});

it('ignores an old completion after a sign out', () => {
  render();
  unlock();
  act(() => {
    layout()();
  });
  unlock(false);
  act(() => mockAnimate.mock.calls[0][2](true));
  expect(login()).toHaveLength(1);
  expect(home()).toHaveLength(0);
});
