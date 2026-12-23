import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { TasbeehTapOrb } from '../../src/components/organisms/TasbeehCounter/TasbeehTapOrb';

jest.mock('react-native-svg', () => ({
  __esModule: true,
  default: 'Svg',
  Circle: 'Circle',
  Defs: 'Defs',
  LinearGradient: 'LinearGradient',
  Stop: 'Stop',
}));
jest.mock('lucide-react-native', () => ({ Droplets: 'Droplets' }));
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  default: { View: 'AnimatedView' },
  useSharedValue: (value: number) => require('react').useRef({ value }).current,
  useAnimatedStyle: () => ({}),
  withTiming: (value: number) => value,
  cancelAnimation: jest.fn(),
  useReducedMotion: () => false,
  withRepeat: () => 0,
  withSequence: () => 0,
  withSpring: () => 0,
  Easing: { out: () => 0, inOut: () => 0 },
}));

test('sustained Tasbeeh taps allow previous rings to finish and expire', () => {
  jest.useFakeTimers();
  const draw = (n: number) => (
    <TasbeehTapOrb
      tapTick={n}
      primary="#000"
      primaryContainer="#111"
      iconColor="#fff"
      scheme="light"
      onPress={jest.fn()}
    />
  );
  let tree!: ReactTestRenderer;
  try {
    act(() => {
      tree = create(draw(0));
    });
    const rings = () =>
      tree.root.findAll(
        node =>
          String(node.type) === 'AnimatedView' &&
          node.props.pointerEvents === 'none',
      ).length;
    for (let i = 1; i <= 100; i++) {
      act(() => {
        jest.advanceTimersByTime(400);
      });
      act(() => {
        tree.update(draw(i));
      });
      if (i === 33 || i === 100) expect(rings()).toBe(3);
    }
    act(() => {
      jest.advanceTimersByTime(1000);
    });
    expect(rings()).toBe(0);
  } finally {
    act(() => tree?.unmount());
    jest.useRealTimers();
  }
});
