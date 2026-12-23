import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import App from '../../App';
import { AnimatedSplashScreen } from '../../src/components/organisms/AnimatedSplashScreen';
import { RootNavigator } from '../../src/navigation/RootNavigator';
import { selectShowOnboarding, useAppStore } from '../../src/store/appStore';
import { mmkv } from '../../src/services/storage';

let mockReady = false;
let mockReduced = false;
const mockFade = jest.fn();
jest.mock('../../src/app/AppProviders', () => ({
  AppProviders: require('react').Fragment,
}));
jest.mock('../../src/navigation/RootNavigator', () => ({
  RootNavigator: () => null,
}));
jest.mock('../../src/components/organisms/AppAlert/AppAlertManager', () => ({
  AppAlertManager: () => null,
}));
jest.mock('../../src/components/atoms/ErrorBoundary', () => ({
  ErrorBoundary: require('react').Fragment,
}));
jest.mock('../../src/theme/useThemePalette', () => ({
  useThemePalette: () => ({ scheme: 'dark' }),
}));
jest.mock('../../src/hooks/useIslamicContext', () => ({
  useIslamicContext: () => ({
    config: {
      splash: {
        logoTint: '#fff',
        backgroundColor: '#000',
        gradient: ['#000', '#222'],
        message: 'Welcome',
      },
    },
  }),
}));
jest.mock('../../src/store/authStore', () => ({
  useAuthStore: (select: Function) => select({ authReady: mockReady }),
}));
jest.mock('react-native-worklets', () => ({
  scheduleOnRN: (fn: Function) => fn(),
}));
jest.mock('react-native-bootsplash', () => ({ hide: jest.fn(async () => {}) }));
jest.mock('react-native-svg', () => ({
  __esModule: true,
  default: 'Svg',
  Defs: 'Defs',
  RadialGradient: 'RadialGradient',
  Stop: 'Stop',
  Rect: 'Rect',
  Path: 'Path',
}));
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  default: { View: 'AnimatedView' },
  useSharedValue: (value: number) => require('react').useRef({ value }).current,
  useAnimatedStyle: () => ({}),
  useReducedMotion: () => mockReduced,
  cancelAnimation: jest.fn(),
  withSequence: () => 0,
  withRepeat: () => 0,
  Easing: { bezier: () => undefined },
  withDelay: (_delay: number, value: number) => value,
  withTiming: (
    value: number,
    config: { duration: number },
    done?: (ok: boolean) => void,
  ) => {
    if (done) {
      mockFade(config.duration);
      done(true);
    }
    return value;
  },
}));

beforeEach(() => {
  mockReady = false;
  mockReduced = false;
  useAppStore.setState({ ...useAppStore.getInitialState(), hasSeenOnboarding: true });
  mockFade.mockClear();
});

test('returning user sees the splash through auth readiness, then the entire overlay leaves once', () => {
  let tree!: ReactTestRenderer;
  act(() => {
    tree = create(<App />);
  });
  expect(tree.root.findAllByType(AnimatedSplashScreen)).toHaveLength(1);
  expect(mockFade).not.toHaveBeenCalled();
  mockReady = true;
  act(() => tree.update(<App />));
  expect(tree.root.findAllByType(AnimatedSplashScreen)).toHaveLength(0);
  expect(tree.root.findAllByType(RootNavigator)).toHaveLength(1);
  expect(mockFade).toHaveBeenCalledTimes(1);
  expect(mockFade).toHaveBeenCalledWith(240);
  act(() => tree.unmount());
});

test('first launch with reduced motion enters onboarding immediately', () => {
  mockReduced = true;
  useAppStore.setState({ hasSeenOnboarding: false });
  let tree!: ReactTestRenderer;
  act(() => {
    tree = create(<App />);
  });
  expect(tree.root.findAllByType(AnimatedSplashScreen)).toHaveLength(0);
  expect(mockFade).toHaveBeenCalledWith(0);
  act(() => tree.unmount());
});

test('the first visit introduces the brand without waiting for sign-in', () => {
  useAppStore.setState({ hasSeenOnboarding: false });
  let tree!: ReactTestRenderer;
  act(() => {
    tree = create(<App />);
  });
  expect(mockFade).toHaveBeenCalledWith(380);
  expect(tree.root.findAllByType(AnimatedSplashScreen)).toHaveLength(0);
  expect(tree.root.findAllByType(RootNavigator)).toHaveLength(1);
  act(() => tree.unmount());
});

test('replay shows the full opening again without resetting first-launch history', () => {
  mockReady = true;
  let tree!: ReactTestRenderer;
  act(() => {
    tree = create(<App />);
  });
  const app = useAppStore.getState;
  expect(selectShowOnboarding(app())).toBe(false);
  const saved = mmkv.getString('sazda-app');
  expect(saved).toBeDefined();
  for (let i = 0; i < 2; i++) {
    act(() => { app().replayOnboarding(); });
    expect(mockFade).toHaveBeenLastCalledWith(380);
    expect(app().showSplash).toBe(false);
    expect(selectShowOnboarding(app())).toBe(true);
    expect(mmkv.getString('sazda-app')).toBe(saved);
    act(() => { app().completeOnboarding(); });
    expect(selectShowOnboarding(app())).toBe(false);
  }
  expect(mockFade).toHaveBeenCalledTimes(3);
  act(() => tree.unmount());
});
