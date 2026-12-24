import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { BackHandler, TextInput } from 'react-native';
import { DailyDuasScreen } from '../../src/screens/tools/DailyDuasScreen';
import { beginAccountSession } from '../../src/services/accountScope';
import { DAILY_DUAS } from '../../src/data/dailyDuas';

const mockGoBack = jest.fn();
const mockStorage = new Map();
let mockReduce = false;
jest.mock('react-native-mmkv', () => {
  const react = require('react');
  function setting(key: string) {
    const [value, set] = react.useState(() => mockStorage.get(key));
    return [
      value,
      react.useCallback(
        (change: unknown) => {
          const next =
            typeof change === 'function'
              ? change(mockStorage.get(key))
              : change;
          mockStorage.set(key, next);
          set(next);
        },
        [key],
      ),
    ];
  }
  return {
    createMMKV: () => ({}),
    useMMKVString: setting,
    useMMKVBoolean: setting,
  };
});
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ goBack: mockGoBack }),
  useFocusEffect: require('react').useEffect,
  usePreventRemove: jest.fn(),
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 28, left: 0, right: 0, bottom: 20 }),
}));
jest.mock('../../src/screens/tools/DuaArt', () => ({ DuaArt: 'Art' }));
jest.mock('../../src/components/atoms/MotionPressable', () => ({
  MotionPressable: 'Button',
}));
jest.mock('../../src/components/atoms/FocusedStatusBar', () => ({
  FocusedStatusBar: () => null,
}));
jest.mock('../../src/theme/useThemePalette', () => ({
  useThemePalette: () => ({ scheme: 'light' }),
}));
jest.mock('@lodev09/react-native-true-sheet', () => {
  const R = require('react');
  return {
    TrueSheet: R.forwardRef(
      (
        props: {
          children: React.ReactNode;
          footer: React.ReactNode;
          onDidDismiss: () => void;
        },
        ref: React.Ref<unknown>,
      ) => {
        R.useImperativeHandle(ref, () => ({
          present: jest.fn(),
          dismiss: props.onDidDismiss,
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
jest.mock('lucide-react-native', () => ({
  ArrowLeft: 'Left',
  ArrowRight: 'Right',
  Bookmark: 'Bookmark',
  ChevronDown: 'Chevron',
  X: 'X',
  Sparkle: 'Sparkle',
  Search: 'Search',
}));
jest.mock('react-native-reanimated', () => {
  const R = require('react');
  const { View, Text, FlatList } = require('react-native');
  const motion = { duration: () => motion, easing: () => motion };
  return {
    __esModule: true,
    default: { View, Text, FlatList },
    useSharedValue: (value: number) => R.useRef({ value }).current,
    useAnimatedStyle: () => ({}),
    useAnimatedScrollHandler: () => undefined,
    withTiming: (n: number) => n,
    useReducedMotion: () => mockReduce,
    LinearTransition: motion,
    FadeIn: motion,
    FadeOut: motion,
    Easing: { bezier: jest.fn() },
  };
});
let tree: ReactTestRenderer;
const render = () =>
  act(() => {
    tree = create(<DailyDuasScreen />);
  });
const button = (label: string) =>
  tree.root
    .findAll(
      n => String(n.type) === 'Button' && n.props.accessibilityLabel === label,
    )
    .at(-1)!;
const press = (label: string) =>
  act(() => {
    button(label).props.onPress();
  });
const open = (id: string) => {
  const d = DAILY_DUAS.find(item => item.id === id)!;
  press(`${d.title}. ${d.arabic}`);
};
const sheet = () => tree.root.find(n => String(n.type) === 'Sheet');
beforeEach(() => {
  mockStorage.clear();
  jest.clearAllMocks();
  mockReduce = false;
  beginAccountSession(null);
});
afterEach(() => {
  act(() => tree.unmount());
  beginAccountSession(null);
  jest.restoreAllMocks();
});

test('Back closes the reader, then search, retaining the same filtered list', () => {
  const listen = jest.spyOn(BackHandler, 'addEventListener');
  render();
  press('Worship');
  const filter = button('Worship');
  press('Search duas');
  act(() => tree.root.findByType(TextInput).props.onChangeText('parents'));
  open('parents');
  expect(button('Previous dua').props.disabled).toBe(true);
  const visible = sheet();
  press('Next dua');
  expect(sheet()).toBe(visible);
  expect(button('Next dua').props.disabled).toBe(true);
  act(() => visible.props.onDidDismiss());
  expect(tree.root.findByType(TextInput).props.value).toBe('parents');
  const back = listen.mock.calls.at(-1)![1];
  act(() => {
    expect(back({ type: 'hardwareBackPress', timeStamp: 1 })).toBe(true);
  });
  expect(button('Worship')).toBe(filter);
  expect(filter.props.accessibilityState.selected).toBe(true);
  expect(mockGoBack).not.toHaveBeenCalled();
  press('Back to Tools');
  expect(mockGoBack).toHaveBeenCalledTimes(1);
});

test('guest bookmarks survive remount and stay separate from a signed-in account', () => {
  render();
  press('Save When waking up');
  act(() => tree.unmount());
  beginAccountSession('signed-in');
  render();
  expect(button('Save When waking up')).toBeDefined();
  act(() => tree.unmount());
  beginAccountSession(null);
  render();
  press('Saved');
  open('wake-up');
  press('Remove When waking up from saved duas');
  expect(sheet()).toBeDefined();
  press('Close dua');
  expect(
    tree.root.findAll(n => n.children.includes('No saved duas yet')).length,
  ).toBeGreaterThan(0);
});

test.each([false, true])(
  'reading preferences remain independent across duas (reduced motion %s)',
  reduced => {
    mockReduce = reduced;
    render();
    open('wake-up');
    press('Hindi pronunciation');
    press('Next dua');
    expect(
      button('Hindi pronunciation').props.accessibilityState.expanded,
    ).toBe(false);
    expect(button('Hindi meaning').props.accessibilityState.expanded).toBe(
      true,
    );
    press('Close dua');
    expect(mockGoBack).not.toHaveBeenCalled();
  },
);
