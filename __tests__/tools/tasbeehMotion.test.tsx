import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { TextInput, Modal } from 'react-native';
import { TasbeehScreen } from '../../src/screens/tools/TasbeehScreen';
import {
  controlsOpacity,
  focusGeometry,
  useTasbeehDock,
} from '../../src/components/organisms/TasbeehCounter/tasbeehFocus';
import { beadPosition } from '../../src/components/organisms/TasbeehCounter/TasbeehStrand';
import { useTasbeehStore } from '../../src/store/tasbeehStore';
import { scheduleTasbeehCloudSync } from '../../src/services/firebase/tasbeehCloudSync';
import {
  tasbeehCycleComplete,
  tasbeehPhraseComplete,
  tasbeehTapLight,
} from '../../src/utils/tasbeehHaptics';

let mockReduced = false;
jest.mock('react-native-gesture-handler', () => ({
  GestureDetector: 'GestureDetector',
  useCompetingGestures: (touch: unknown, pan: unknown) => ({ tap: touch, pan }),
  usePanGesture: (config: unknown) => config,
  useTapGesture: (config: unknown) => config,
}));
jest.mock('react-native-worklets', () => {
  const invoke = (fn: (...args: unknown[]) => void, ...args: unknown[]) =>
    fn(...args);
  return { scheduleOnRN: invoke, scheduleOnUI: invoke };
});
jest.mock('react-native-svg', () => ({
  __esModule: true,
  default: 'Svg',
  G: 'Group',
  Path: 'Path',
  Circle: 'Circle',
  Defs: 'Defs',
  LinearGradient: 'LinearGradient',
  RadialGradient: 'RadialGradient',
  Stop: 'Stop',
}));
jest.mock('lucide-react-native', () => ({
  ArrowLeft: 'Back',
  Maximize2: 'Enter',
  Minimize2: 'Exit',
  Vibrate: 'Vibrate',
  VibrateOff: 'Off',
  RotateCcw: 'Reset',
  Pencil: 'Edit',
  ChevronsUpDown: 'More',
  Check: 'Check',
  ArrowRight: 'ArrowRight',
  X: 'X',
}));
const mockDismiss = jest.fn();
jest.mock('@lodev09/react-native-true-sheet', () => {
  const R = require('react');
  return {
    TrueSheet: R.forwardRef(
      (
        props: {
          children: React.ReactNode;
          footer?: React.ReactNode;
          onDidDismiss: () => void;
        },
        ref: React.Ref<unknown>,
      ) => {
        R.useImperativeHandle(ref, () => ({
          present: jest.fn(),
          dismiss: () => {
            mockDismiss();
            props.onDidDismiss();
          },
        }));
        return R.createElement(
          'Sheet',
          { onDidDismiss: props.onDidDismiss },
          props.children,
          props.footer,
        );
      },
    ),
  };
});
jest.mock('react-native-reanimated', () => {
  const fade = {
    duration: () => fade,
    withInitialValues: () => fade,
    easing: () => fade,
  };
  return {
    __esModule: true,
    default: { View: 'AnimatedView', Text: 'Text' },
    FadeIn: fade,
    FadeOut: fade,
    LinearTransition: fade,
    ZoomIn: fade,
    useSharedValue: (value: number) =>
      require('react').useRef({ value }).current,
    useAnimatedStyle: () => ({}),
    useReducedMotion: () => mockReduced,
    withTiming: (n: number) => n,
    withSequence: (...values: number[]) => values[values.length - 1],
    withSpring: (n: number) => n,
    Easing: { bezier: () => 0, out: () => 0 },
  };
});
let mockBack: (() => void) | undefined;
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({}),
  useFocusEffect: (effect: () => void) =>
    require('react').useEffect(effect, [effect]),
  usePreventRemove: (active: boolean, exit: () => void) => {
    mockBack = active ? exit : undefined;
  },
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 30, left: 0, right: 0, bottom: 18 }),
}));
jest.mock('../../src/theme/useThemePalette', () => ({
  useThemePalette: () => ({ scheme: 'light' }),
}));
jest.mock('../../src/components/atoms/FocusedStatusBar', () => ({
  FocusedStatusBar: () => null,
}));
jest.mock('../../src/components/atoms/MotionPressable', () => ({
  MotionPressable: 'Button',
}));
jest.mock('../../src/store/authStore', () => ({ useAuthStore: () => null }));
jest.mock('../../src/services/firebase/tasbeehCloudSync', () => ({
  setTasbeehSyncUser: jest.fn(),
  scheduleTasbeehCloudSync: jest.fn(),
}));
jest.mock('../../src/utils/tasbeehHaptics', () => ({
  tasbeehTapLight: jest.fn(),
  tasbeehPhraseComplete: jest.fn(),
  tasbeehCycleComplete: jest.fn(),
}));

const AFTER_SALAH =
  'After Salah. SubhanAllah 33, Alhamdulillah 33 and Allahu Akbar 34';
const HUNDRED = 'One dhikr, 100 times';
const AFTER_SALAH_ROW =
  'After Salah sequence. SubhanAllah 33, Alhamdulillah 33 and Allahu Akbar 34';
const ISTIGHFAR = 'Astaghfirullah. I seek forgiveness from Allah';
const RESET_NOTICE = 'Switching resets this count. Completed cycles are kept.';
const settle = () =>
  act(() => {
    jest.advanceTimersByTime(200);
  });
let tree: ReactTestRenderer;
const state = useTasbeehStore.getState;
const findStrand = () =>
  tree.root.find(node => node.props.travel != null && node.props.size != null);
function render() {
  act(() => {
    tree = create(<TasbeehScreen />);
  });
}
function button(name: string) {
  return tree.root.findAll(
    node =>
      node.props.accessibilityLabel === name &&
      (typeof node.props.onPress === 'function' ||
        typeof node.props.onAccessibilityAction === 'function'),
  )[0].props;
}
function press(name: string) {
  act(() => {
    button(name).onPress();
  });
}
const gestures = () =>
  tree.root.find(node => String(node.type) === 'GestureDetector').props.gesture;
function tap(n: number) {
  const handler = gestures().tap;
  act(() => {
    for (let i = 0; i < n; i++) {
      handler.onBegin();
      handler.onActivate();
      handler.onFinalize();
    }
  });
}
const textVisible = (value: string) =>
  tree.root.findAll(node => node.children.includes(value)).length > 0;
beforeEach(() => {
  jest.useFakeTimers();
  mockReduced = false;
  jest.clearAllMocks();
  useTasbeehStore.setState(useTasbeehStore.getInitialState());
});
afterEach(() => {
  act(() => tree?.unmount());
  jest.useRealTimers();
});

test('sustained taps reuse two ripple layers and advance 33, 33, 34 without lost presses', () => {
  render();
  const rings = () =>
    tree.root.findAll(
      node =>
        String(node.type) === 'AnimatedView' &&
        node.props.pointerEvents === 'none' &&
        node.props.style?.[0]?.borderRadius === 999,
    );
  const initial = rings();
  expect(initial).toHaveLength(2);
  tap(33);
  expect(state()).toMatchObject({ currentCount: 0, phaseIndex: 1, cycles: 0 });
  expect(textVisible('Phrase complete')).toBe(true);
  tap(33);
  expect(state().getTarget()).toBe(34);
  tap(33);
  expect(state().currentCount).toBe(33);
  expect(scheduleTasbeehCloudSync).not.toHaveBeenCalled();
  tap(1);
  expect(state()).toMatchObject({ currentCount: 0, phaseIndex: 0, cycles: 1 });
  expect(state().lastUpdatedAt).toBe(Date.now());
  expect(scheduleTasbeehCloudSync).toHaveBeenCalledTimes(1);
  expect(tasbeehTapLight).toHaveBeenCalledTimes(97);
  expect(tasbeehPhraseComplete).toHaveBeenCalledTimes(2);
  expect(tasbeehCycleComplete).toHaveBeenCalledTimes(1);
  expect(textVisible('Cycle complete')).toBe(true);
  act(() => {
    jest.advanceTimersByTime(1600);
  });
  expect(textVisible('Tap or swipe to count')).toBe(true);
  rings().forEach((ring, i) => expect(ring).toBe(initial[i]));
});

test('same goal, cancelling a switch and Android Back preserve the active count', () => {
  render();
  tap(12);
  press(AFTER_SALAH);
  expect(state().currentCount).toBe(12);
  press(HUNDRED);
  press('Cancel');
  expect(state().currentCount).toBe(12);
  press('Custom goal, 33 times. Edit goal');
  act(() => tree.root.findByType(Modal).props.onRequestClose());
  expect(state().currentCount).toBe(12);
  press(HUNDRED);
  press('Switch goal');
  expect(state().currentCount).toBe(0);
  tap(101);
  expect(state()).toMatchObject({ currentCount: 1, cycles: 1 });
});

test('custom goal validates the complete input and preserves progress when unchanged', () => {
  render();
  const enter = (value: string) =>
    act(() => tree.root.findByType(TextInput).props.onChangeText(value));
  press('Custom goal, 33 times. Edit goal');
  for (const invalid of ['', '0', '1.5', '-2', '99a', '10000']) {
    enter(invalid);
    expect(button('Save goal').disabled).toBe(true);
  }
  enter('9999');
  press('Save goal');
  expect(state().getTarget()).toBe(9999);
  tap(9);
  press('Custom goal, 9999 times. Edit goal');
  press('Save goal');
  expect(state().currentCount).toBe(9);
  press('Custom goal, 9999 times. Edit goal');
  enter('1');
  press('Save goal');
  tap(3);
  expect(state()).toMatchObject({ cycles: 3, currentCount: 0 });
});

test('count reset preserves cycles, full reset requires explicit confirmation', () => {
  useTasbeehStore.setState({ cycles: 4, currentCount: 6, phaseIndex: 1 });
  render();
  press('Reset Tasbeeh');
  press('Cancel');
  expect(state().currentCount).toBe(6);
  press('Reset Tasbeeh');
  press('Reset count');
  expect(state()).toMatchObject({ cycles: 4, currentCount: 0, phaseIndex: 1 });
  tap(2);
  press('Reset Tasbeeh');
  press('Reset all cycles');
  expect(state().cycles).toBe(4);
  press('Reset all');
  expect(state()).toMatchObject({ cycles: 0, currentCount: 0, phaseIndex: 0 });
});

test('reduced motion and vibration off still count and show completion', () => {
  mockReduced = true;
  render();
  press('Vibration');
  tap(100);
  expect(state().cycles).toBe(1);
  expect(textVisible('Cycle complete')).toBe(true);
  expect(tasbeehCycleComplete).not.toHaveBeenCalled();
  expect(tasbeehTapLight).not.toHaveBeenCalled();
  expect(tasbeehPhraseComplete).not.toHaveBeenCalled();
  expect(button('Count SubhanAllah').accessibilityValue.text).toBe('0 of 33');
  expect(findStrand().props.travel.value).toBe(0);
});

test.each([false, true])(
  'goal reversals keep the phrase, step rail and counter mounted (reduced motion %s)',
  reduced => {
    mockReduced = reduced;
    render();
    const steps = tree.root.findByProps({
      accessibilityLabel: 'Phrase 1 of 3',
    });
    const opener = () =>
      tree.root.findByProps({ accessibilityLabel: 'Choose dhikr' });
    const phrase = opener();
    const strand = findStrand();
    for (const goal of [HUNDRED, AFTER_SALAH, HUNDRED]) {
      press(goal);
      expect(opener()).toBe(phrase);
      expect(findStrand()).toBe(strand);
      expect(steps.props.accessibilityElementsHidden).toBe(goal === HUNDRED);
      expect(steps.props.accessibilityLabel).toBe(
        goal === HUNDRED ? undefined : 'Phrase 1 of 3',
      );
    }
    press('Custom goal, 33 times. Edit goal');
    press('Save goal');
    expect(opener()).toBe(phrase);
    expect(steps.props.importantForAccessibility).toBe('no-hide-descendants');
    press(AFTER_SALAH);
    for (const phase of [2, 3, 1]) {
      tap(state().getTarget());
      expect(steps.props.accessibilityLabel).toBe(`Phrase ${phase} of 3`);
      expect(findStrand()).toBe(strand);
    }
  },
);

test('100 and custom goals keep the same strand and advance smoothly across cycles', () => {
  render();
  const strand = findStrand();
  const travel = strand.props.travel;
  press(HUNDRED);
  expect(travel.value).toBe(2);
  tap(99);
  expect(travel.value).toBe(101);
  expect(button('Count SubhanAllah').accessibilityValue.text).toBe('99 of 100');
  tap(1);
  expect(travel.value).toBe(102);
  press('Custom goal, 33 times. Edit goal');
  act(() => tree.root.findByType(TextInput).props.onChangeText('9999'));
  press('Save goal');
  expect(travel.value).toBe(104);
  expect(findStrand()).toBe(strand);
  expect(textVisible('Cycle complete')).toBe(false);
  expect(button('Count SubhanAllah').accessibilityValue.text).toBe('0 of 9999');
});

test('a dhikr preview switches only after confirmation and keeps completed cycles', () => {
  useTasbeehStore.setState({ cycles: 2 });
  render();
  tap(5);
  press('Choose dhikr');
  expect(textVisible('SubhanAllah · 5 of 33')).toBe(true);
  expect(textVisible(RESET_NOTICE)).toBe(false);
  press('SubhanAllahi wa bihamdihi. Glory and praise be to Allah');
  press(ISTIGHFAR);
  settle();
  expect(textVisible(RESET_NOTICE)).toBe(true);
  expect(state()).toMatchObject({ goalMode: 'traditional33', currentCount: 5 });
  expect(button(ISTIGHFAR).accessibilityState.checked).toBe(true);
  expect(button(AFTER_SALAH_ROW).accessibilityState.checked).toBe(false);
  press('Switch');
  expect(state()).toMatchObject({
    dhikr: 'istighfar',
    goalMode: 'single100',
    currentCount: 0,
    cycles: 2,
  });
  expect(tree.root.findAll(n => String(n.type) === 'Sheet')).toHaveLength(0);
  expect(textVisible('أَسْتَغْفِرُ اللَّهَ')).toBe(true);
  expect(button('Count Astaghfirullah').accessibilityValue.text).toBe(
    '0 of 100',
  );
  press('Choose dhikr');
  press(AFTER_SALAH_ROW);
  expect(textVisible('33 · 33 · 34')).toBe(true);
  press('Start');
  expect(state()).toMatchObject({ goalMode: 'traditional33', cycles: 2 });
  expect(button('Count SubhanAllah').accessibilityValue.text).toBe('0 of 33');
});

test.each(['Close', 'native dismissal', 'Resume'])(
  '%s preserves the active phase and discards any draft',
  exit => {
    useTasbeehStore.setState({ phaseIndex: 2, currentCount: 4, cycles: 2 });
    render();
    const before = state();
    const strand = findStrand();
    press('Choose dhikr');
    expect(textVisible('Allahu Akbar · 4 of 34')).toBe(true);
    press(ISTIGHFAR);
    if (exit === 'native dismissal') {
      act(() =>
        tree.root.find(n => String(n.type) === 'Sheet').props.onDidDismiss(),
      );
    } else {
      if (exit === 'Resume') press(AFTER_SALAH_ROW);
      press(exit);
    }
    settle();
    expect(state()).toBe(before);
    expect(findStrand()).toBe(strand);
    expect(button('Choose dhikr').accessibilityState.expanded).toBe(false);
    press('Choose dhikr');
    expect(button(AFTER_SALAH_ROW).accessibilityState.checked).toBe(true);
  },
);

test('preview warns between phases even when the next phrase is still at zero', () => {
  useTasbeehStore.setState({ phaseIndex: 1 });
  render();
  press('Choose dhikr');
  press(ISTIGHFAR);
  expect(textVisible(RESET_NOTICE)).toBe(true);
  press('Close');
  expect(state().phaseIndex).toBe(1);
});

test('a single dhikr inherits the custom goal shown before starting', () => {
  mockReduced = true;
  useTasbeehStore.setState({
    goalMode: 'custom',
    customTarget: 57,
    hapticsEnabled: false,
  });
  render();
  press('Choose dhikr');
  press(ISTIGHFAR);
  expect(textVisible('57 times')).toBe(true);
  expect(textVisible(RESET_NOTICE)).toBe(false);
  press('Start');
  expect(state()).toMatchObject({
    goalMode: 'custom',
    dhikr: 'istighfar',
    customTarget: 57,
  });
  tap(3);
  press('Choose dhikr');
  press(ISTIGHFAR);
  press('Resume');
  expect(button('Count Astaghfirullah').accessibilityValue.text).toBe(
    '3 of 57',
  );
});

test('each tap draws one bead through the centre without collisions or visible recycling', () => {
  const slots = Array.from({ length: 9 }, (_, i) => i);
  for (let step = 0; step < 18; step++) {
    expect(beadPosition(step % slots.length, step).x).toBeCloseTo(0);
    expect(beadPosition((step + 1) % slots.length, step).x).toBeGreaterThan(60);
  }
  for (let tick = 0; tick < 180; tick++) {
    const visible = slots
      .map(i => beadPosition(i, tick / 20))
      .filter(p => p.opacity > 0)
      .sort((a, b) => a.x - b.x);
    for (let i = 1; i < visible.length; i++) {
      const a = visible[i - 1],
        b = visible[i];
      expect(Math.hypot(b.x - a.x, b.y - a.y)).toBeGreaterThan(
        31 * (a.scale + b.scale),
      );
    }
  }
});

test('pulls track the thumb, respect cancellation and count once per horizontal release', () => {
  render();
  const travel = findStrand().props.travel;
  const { pan } = gestures();
  const move = (translationX: number) =>
    act(() => pan.onUpdate({ translationX }));
  const release = (
    translationX: number,
    translationY = 0,
    velocityX = 0,
    canceled = false,
  ) =>
    act(() =>
      pan.onDeactivate({ translationX, translationY, velocityX, canceled }),
    );
  move(-38);
  expect(travel.value).toBeGreaterThan(0);
  expect(state().currentCount).toBe(0);
  move(-6);
  release(-6, 0, 700);
  expect(travel.value).toBe(0);
  release(48, 90);
  release(80, 0, 0, true);
  release(16, 0, -780);
  expect(state().currentCount).toBe(0);
  move(-300);
  expect(travel.value).toBe(1);
  release(-300);
  expect(state().currentCount).toBe(1);
  expect(travel.value).toBe(1);
  release(18, 0, 850);
  expect(travel.value).toBe(0);
  expect(state().currentCount).toBe(2);
  expect(tasbeehTapLight).toHaveBeenCalledTimes(2);
  act(() => pan.onTouchesDown({ numberOfTouches: 2 }));
  release(-80);
  expect(state().currentCount).toBe(2);
  tap(1);
  expect(state().currentCount).toBe(3);
});

test('focus has a single working counter and Back and Exit restore all controls', () => {
  render();
  tap(32);
  const strand = findStrand();
  const clock = useTasbeehDock.getState().progress;
  press('Enter focus mode');
  expect(tree.root.findAllByType(Modal)).toHaveLength(0);
  expect(useTasbeehDock.getState().hidden).toBe(true);
  expect(clock?.value).toBe(1);
  expect(findStrand()).toBe(strand);
  expect(strand.props.travel.value).toBe(32);
  act(() =>
    gestures().pan.onDeactivate({
      translationX: -70,
      translationY: 2,
      velocityX: -120,
    }),
  );
  expect(state().phaseIndex).toBe(1);
  expect(textVisible('Phrase complete')).toBe(true);
  expect(tasbeehPhraseComplete).toHaveBeenCalledTimes(1);
  act(() =>
    button('Count Alhamdulillah').onAccessibilityAction({
      nativeEvent: { actionName: 'activate' },
    }),
  );
  expect(mockBack).toBeDefined();
  act(() => mockBack?.());
  expect(useTasbeehDock.getState().hidden).toBe(false);
  expect(clock?.value).toBe(0);
  expect(findStrand()).toBe(strand);
  expect(strand.props.travel.value).toBe(34);
  expect(textVisible('After Salah')).toBe(true);
  expect(button('Count Alhamdulillah').accessibilityValue.text).toBe('1 of 33');
  press('Enter focus mode');
  press('Exit focus mode');
  expect(mockBack).toBeUndefined();
  expect(findStrand()).toBe(strand);
  expect(textVisible('Phrase complete')).toBe(true);
  expect(textVisible('Reset')).toBe(true);
  expect(tree.root.findAllByType(Modal)).toHaveLength(0);
});

test('reduced motion switches in place and leaving the screen releases the dock', () => {
  mockReduced = true;
  render();
  const strand = findStrand();
  press('Enter focus mode');
  expect(useTasbeehDock.getState().progress?.value).toBe(1);
  press('Exit focus mode');
  expect(useTasbeehDock.getState().progress?.value).toBe(0);
  expect(findStrand()).toBe(strand);
  press('Enter focus mode');
  act(() => tree.unmount());
  expect(useTasbeehDock.getState()).toEqual({ progress: null, hidden: false });
});

test('focus keeps room for the completion label on compact and large screens', () => {
  expect(controlsOpacity(0)).toBe(1);
  expect(controlsOpacity(1)).toBe(0);
  expect(focusGeometry(218, 320, -60)).toEqual({ shift: 0, scale: 1 });
  for (const [size, width, room] of [
    [218, 320, 40],
    [320, 412, 152],
    [352, 768, 190],
  ]) {
    const { shift, scale } = focusGeometry(size, width, room);
    expect(scale * size).toBeLessThanOrEqual(width - 36);
    expect(shift + ((scale - 1) * size) / 2).toBeLessThanOrEqual(room);
  }
});

test('the middle bead takes up slack first and the strand is symmetric in either hand', () => {
  const progress = 0.1;
  const lead = Math.abs(beadPosition(0, progress).x);
  const next = beadPosition(1, 0).x - beadPosition(1, progress).x;
  expect(lead).toBeGreaterThan(next * 1.5);
  for (let i = 0; i < 9; i++) {
    for (let j = 0; j < 100; j++) {
      const p = j / 10;
      const left = beadPosition(i, p);
      const right = beadPosition(9 - i, -p, -1);
      expect(right.opacity).toBeCloseTo(left.opacity);
      if (!left.opacity) continue; // Hidden pieces cross the recycling boundary.
      expect(right.x).toBeCloseTo(-left.x);
      expect(right.y).toBeCloseTo(left.y);
    }
  }
});
