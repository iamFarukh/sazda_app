import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { AppState } from 'react-native';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { PrepareTabs } from '../../src/navigation/PrepareTabs';

jest.mock('@react-navigation/native', () =>
  jest.requireActual('@react-navigation/routers'),
);
let mockLowRam = false;
jest.mock('react-native-device-info', () => ({
  isLowRamDevice: () => mockLowRam,
}));
let mockSplash = false;
jest.mock('../../src/store/appStore', () => ({
  useAppStore: (select: (state: object) => unknown) =>
    select({ showSplash: mockSplash }),
}));
jest.mock('react-native', () => ({
  AppState: { currentState: 'active', addEventListener: jest.fn() },
  Platform: { OS: 'android' },
}));

const dispatch = jest.fn();
const originalIdle = globalThis.requestIdleCallback;
const originalCancel = globalThis.cancelIdleCallback;
let tree: ReactTestRenderer;
let change: (state: 'active' | 'background') => void;
function props() {
  const state = {
    key: 'main',
    index: 0,
    preloadedRouteKeys: [] as string[],
    routes: ['HomeTab', 'QuranTab', 'ToolsTab', 'ProfileTab', 'QiblaTab'].map(
      name => ({
        name,
        key: name + '-key',
      }),
    ),
  };
  return {
    state,
    navigation: { dispatch, getState: () => state },
  } as unknown as BottomTabBarProps;
}

function mount(input: BottomTabBarProps) {
  act(() => {
    tree = create(<PrepareTabs {...input} />);
  });
}
const advance = () =>
  act(() => {
    jest.advanceTimersByTime(1000);
  });

beforeEach(() => {
  mockLowRam = false;
  mockSplash = false;
  jest.useFakeTimers();
  dispatch.mockClear();
  AppState.currentState = 'active';
  (AppState.addEventListener as jest.Mock).mockImplementation((_, listener) => {
    change = state => {
      AppState.currentState = state;
      listener(state);
    };
    return { remove: jest.fn() };
  });
  globalThis.requestIdleCallback = fn =>
    setTimeout(
      () => fn({ didTimeout: false, timeRemaining: () => 10 }),
      1,
    ) as unknown as number;
  globalThis.cancelIdleCallback = id => clearTimeout(id);
});
afterEach(() => {
  act(() => tree.unmount());
  jest.useRealTimers();
  globalThis.requestIdleCallback = originalIdle;
  globalThis.cancelIdleCallback = originalCancel;
});

test('prepares one unvisited tab without navigating or replacing a pending shortcut', () => {
  const input = props();
  Object.assign(input.state.routes[1], { params: { screen: 'SurahReader' } });
  input.state.preloadedRouteKeys.push('ToolsTab-key');
  mount(input);
  advance();
  expect(dispatch).toHaveBeenCalledTimes(1);
  expect(dispatch).toHaveBeenCalledWith(
    expect.objectContaining({
      type: 'PRELOAD',
      target: 'main',
      payload: expect.objectContaining({ name: 'ProfileTab' }),
    }),
  );
});
test('pauses in background and rechecks the current route before mounting', () => {
  const input = props();
  mount(input);
  change('background');
  advance();
  expect(dispatch).not.toHaveBeenCalled();
  change('active');
  input.navigation.getState = () => ({ ...input.state, index: 2 });
  advance();
  expect(dispatch).not.toHaveBeenCalled();
  input.navigation.getState = () => input.state;
  change('active');
  advance();
  expect(dispatch).toHaveBeenCalledTimes(1);
});
test('splash and a nested calendar keep the tab queue paused', () => {
  mockSplash = true;
  const input = props();
  mount(input);
  advance();
  mockSplash = false;
  const nested = props();
  nested.state.routes[0].state = {
    index: 1,
    routes: [{ name: 'HomeMain' }, { name: 'HijriCalendar' }],
  };
  act(() => tree.update(<PrepareTabs {...nested} />));
  advance();
  expect(dispatch).not.toHaveBeenCalled();
});

test('low-RAM devices keep unvisited tabs lazy', () => {
  mockLowRam = true;
  mount(props());
  advance();
  expect(dispatch).not.toHaveBeenCalled();
});
