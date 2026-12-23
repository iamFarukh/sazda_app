import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import type { SharedValue } from 'react-native-reanimated';
import { useLibrarySection } from '../../src/screens/quran/useLibrarySection';

const mockPending: Array<(finished: boolean) => void> = [];
jest.mock('react-native-reanimated', () => ({
  Easing: { bezier: jest.fn(), inOut: jest.fn() },
  useSharedValue: (value: number) => require('react').useRef({ value }).current,
  withTiming: (
    target: number,
    _: unknown,
    finish?: (done: boolean) => void,
  ) => {
    if (finish) mockPending.push(finish);
    return target;
  },
}));
jest.mock('react-native-worklets', () => ({
  scheduleOnRN: (fn: (...args: unknown[]) => void, ...args: unknown[]) =>
    fn(...args),
}));
jest.mock('../../src/utils/appHaptics', () => ({ hapticLight: jest.fn() }));

let tree: ReactTestRenderer;
let section: ReturnType<typeof useLibrarySection>;
const scrollTo = jest.fn();
const offset = { value: 0 } as SharedValue<number>;
const header = { value: 380 } as SharedValue<number>;
function Library({ reduced }: { reduced: boolean }) {
  section = useLibrarySection(offset, header, scrollTo, reduced);
  return null;
}
function mount(y: number, reduced = false) {
  offset.value = y;
  act(() => {
    tree = create(<Library reduced={reduced} />);
  });
}
afterEach(() => {
  act(() => tree.unmount());
  mockPending.length = 0;
  scrollTo.mockClear();
});

test('keeps rows still until the dissolve and preserves a partially visible header', () => {
  mount(120);
  act(() => section.select('Juz'));
  expect(section.active).toBe('Juz');
  expect(section.displayed).toBe('Surahs');
  act(() => mockPending[0](true));
  expect(section.displayed).toBe('Juz');
  expect(section.cover.value).toBe(0);
  expect(scrollTo).not.toHaveBeenCalled();
});

test('rapid taps ignore old completions, including a second tap on the same destination', () => {
  mount(381);
  act(() => section.select('Juz'));
  act(() => section.select('Saved'));
  act(() => section.select('Juz'));
  act(() => {
    mockPending[0](true);
    mockPending[1](true);
  });
  expect(section.displayed).toBe('Surahs');
  expect(scrollTo).not.toHaveBeenCalled();
  act(() => mockPending[2](true));
  expect(section.displayed).toBe('Juz');
  expect(scrollTo).toHaveBeenCalledTimes(1);
  expect(scrollTo).toHaveBeenCalledWith(380, false);
});

test('reversing in the same render leaves no lingering cover or list reset', () => {
  mount(381);
  act(() => {
    section.select('Juz');
    section.select('Surahs');
  });
  act(() => mockPending[0](true));
  expect(section.displayed).toBe('Surahs');
  expect(section.cover.value).toBe(0);
  expect(scrollTo).not.toHaveBeenCalled();
});

test('reduced motion switches instantly and reselects without smooth scrolling', () => {
  mount(381, true);
  act(() => section.select('Recent'));
  expect(section.displayed).toBe('Recent');
  expect(mockPending).toHaveLength(0);
  expect(scrollTo).toHaveBeenCalledWith(380, false);
  act(() => section.select('Recent'));
  expect(scrollTo).toHaveBeenLastCalledWith(0, false);
});
