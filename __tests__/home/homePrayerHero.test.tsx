import React from 'react';
import { AppState, Text } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import type { SharedValue } from 'react-native-reanimated';
import type { UsePrayerTimesHomeResult } from '../../src/hooks/usePrayerTimesHome';
import {
  countdownText,
  HomePrayerHeroAnimated,
  PrayerGuidance,
} from '../../src/screens/home/HomePrayerHeroAnimated';
import { solarLight } from '../../src/utils/prayerHeroAmbient';
import { PrayerLandscape } from '../../src/screens/home/PrayerLandscape';
import {
  computePrayerHeroState,
  formatTime12h,
} from '../../src/utils/prayerSchedule';

let mockFocused = true;
jest.mock('@react-navigation/native', () => {
  const { useEffect } = require('react');
  return {
    useFocusEffect: (effect: () => void | (() => void)) => {
      const focused = mockFocused;
      useEffect(() => (focused ? effect() : undefined), [effect, focused]);
    },
  };
});
jest.mock('../../src/screens/home/PrayerLandscape', () => ({
  PrayerLandscape: () => null,
}));
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  default: { View: 'AnimatedView' },
  useReducedMotion: () => true,
  useSharedValue: (value: number) => ({ value }),
  useAnimatedStyle: () => ({}),
  useDerivedValue: (derive: () => unknown) => ({ value: derive() }),
}));
jest.mock('lucide-react-native', () => ({
  Clock3: 'Clock3',
  Navigation: 'Navigation',
  RefreshCw: 'RefreshCw',
  Sun: 'Sun',
  Sunrise: 'Sunrise',
  Sunset: 'Sunset',
}));

const day = {
  Fajr: '05:10',
  Sunrise: '06:12',
  Dhuhr: '12:20',
  Asr: '15:45',
  Sunset: '18:04',
  Maghrib: '18:04',
  Isha: '19:25',
};
const scroll = { value: 0 } as SharedValue<number>;
let tree: ReactTestRenderer;
const initialState = AppState.currentState;
beforeEach(() => {
  mockFocused = true;
  jest.useFakeTimers();
  AppState.currentState = 'active';
});
afterEach(() => {
  act(() => tree?.unmount());
  jest.useRealTimers();
  AppState.currentState = initialState;
});

function renderAt(clock: string, mark?: 'prayed' | 'missed') {
  const now = new Date('2026-04-11T' + clock);
  jest.setSystemTime(now);
  const hero = computePrayerHeroState(now, day, { ...day, Fajr: '05:09' });
  const times = { hero } as UsePrayerTimesHomeResult;
  act(() => {
    tree = create(
      <>
        <HomePrayerHeroAnimated
          times={times}
          light={solarLight(day, new Date())}
          scroll={scroll}
          silence={scroll}
          mark={mark}
        />
        <PrayerGuidance times={times} color="#333" />
      </>,
    );
  });
  return hero;
}
const labels = () => tree.root.findAllByType(Text).map(n => n.props.children);

test('Fajr counts down to sunrise and marks the end of Fajr', () => {
  renderAt('06:10:56', 'prayed');
  expect(labels()).toEqual(
    expect.arrayContaining(['Fajr ends', 'Sunrise', 'In 1m 04s']),
  );
  expect(tree.root.findByType(PrayerLandscape).props.light.period).toBe('fajr');
  act(() => {
    jest.advanceTimersByTime(1000);
  });
  expect(labels()).toContain('In 1m 03s');
});

test('the countdown sleeps on a hidden tab and catches up on return', () => {
  const hero = renderAt('06:10:56', 'prayed');
  const renderHero = () => (
    <HomePrayerHeroAnimated
      times={{ hero } as UsePrayerTimesHomeResult}
      scroll={scroll}
      silence={scroll}
      mark="prayed"
    />
  );
  mockFocused = false;
  act(() => tree.update(renderHero()));
  act(() => {
    jest.advanceTimersByTime(5000);
  });
  expect(labels()).toContain('In 1m 04s');
  mockFocused = true;
  act(() => tree.update(renderHero()));
  expect(labels()).toContain('In 59s');
});

test('the sunrise waiting window has its own end time, separate from Zohar', () => {
  const hero = renderAt('06:16:00');
  expect(labels()).toEqual(
    expect.arrayContaining([
      'Zohar',
      'In 6h 4m',
      expect.stringContaining(formatTime12h(hero.headlineTime)),
    ]),
  );
});

test('the next prayer after Isha uses the following morning and the night sky', () => {
  renderAt('20:00:00', 'prayed');
  expect(labels()).toEqual(
    expect.arrayContaining(['Tomorrow', 'Fajr', 'In 9h 9m']),
  );
  expect(tree.root.findByType(PrayerLandscape).props.light.period).toBe('isha');
});

test('late Asr retains Maghrib as the target while showing sunset guidance', () => {
  renderAt('17:55:00');
  expect(labels()).toEqual(
    expect.arrayContaining([
      'Maghrib',
      'In 9 minutes',
      expect.stringContaining('Sunset is approaching'),
    ]),
  );
  expect(tree.root.findByType(PrayerLandscape).props.light.period).toBe('asr');
});

test('a blocked location stays passive until the recovery button is pressed', () => {
  const requestLocation = jest.fn();
  const times = {
    locationAction: 'Open settings',
    requestLocation,
  } as unknown as UsePrayerTimesHomeResult;
  act(() => {
    tree = create(
      <HomePrayerHeroAnimated times={times} scroll={scroll} silence={scroll} />,
    );
  });
  expect(requestLocation).not.toHaveBeenCalled();
  expect(labels()).toContain('Open settings');
  act(() =>
    tree.root
      .find(
        node =>
          node.props.accessibilityLabel === 'Open settings' &&
          typeof node.props.onPress === 'function',
      )
      .props.onPress(),
  );
  expect(requestLocation).toHaveBeenCalledTimes(1);
});

test('a held prayer temporarily replaces the countdown and releasing restores the live target', () => {
  const hero = renderAt('20:00:00');
  const times = { hero } as UsePrayerTimesHomeResult;
  const target = hero.nextPrayerAt.getTime();
  act(() =>
    tree.update(
      <HomePrayerHeroAnimated
        times={times}
        scroll={scroll}
        silence={scroll}
        live={solarLight(day, new Date())}
        light={solarLight(day, new Date(), 'Maghrib')}
        preview={{ name: 'Maghrib', time: '6:04 PM' }}
      />,
    ),
  );
  expect(labels()).toEqual(
    expect.arrayContaining(['Maghrib', 'Today', 'Release to return']),
  );
  expect(tree.root.findByType(PrayerLandscape).props).toMatchObject({
    live: { period: 'isha' },
    light: { period: 'sunset' },
    preview: 'Maghrib',
  });
  expect(labels()).not.toContain('Tomorrow');
  act(() =>
    tree.update(
      <HomePrayerHeroAnimated
        times={times}
        light={solarLight(day, new Date())}
        scroll={scroll}
        silence={scroll}
      />,
    ),
  );
  expect(labels()).toEqual(
    expect.arrayContaining([
      'Isha',
      'Started at',
      expect.stringContaining('Fajr tomorrow at'),
      'In 9h 9m',
    ]),
  );
  expect(hero.nextPrayerAt.getTime()).toBe(target);
  expect(tree.root.findByType(PrayerLandscape).props.preview).toBeUndefined();
});

test('Isha leads until logged and the smaller countdown always refers to tomorrow’s Fajr', () => {
  const hero = renderAt('22:00:23');
  const times = { hero } as UsePrayerTimesHomeResult;
  const start = formatTime12h(hero.currentPeriodStart);
  const next = formatTime12h(hero.nextPrayerAt);
  expect(labels()).toEqual(
    expect.arrayContaining([
      'Isha',
      'Started at',
      `Fajr tomorrow at ${next}`,
      'In 7h 9m',
    ]),
  );
  expect(
    labels().some(
      label => Array.isArray(label) && label[0] === start.split(/\s/)[0],
    ),
  ).toBe(true);
  act(() =>
    tree.update(
      <HomePrayerHeroAnimated
        times={times}
        light={solarLight(day, new Date())}
        scroll={scroll}
        silence={scroll}
        mark="prayed"
      />,
    ),
  );
  expect(labels()).toEqual(
    expect.arrayContaining(['Fajr', 'Tomorrow', 'In 7h 9m']),
  );
  expect(labels()).not.toContain('Started at');
  expect(
    labels().some(
      label => Array.isArray(label) && label[0] === next.split(/\s/)[0],
    ),
  ).toBe(true);
  act(() =>
    tree.update(
      <HomePrayerHeroAnimated
        times={times}
        light={solarLight(day, new Date())}
        scroll={scroll}
        silence={scroll}
      />,
    ),
  );
  expect(labels()).toContain('Isha');
  expect(tree.root.findByType(PrayerLandscape).props.light.period).toBe('isha');
});

test('before dawn Fajr is next today, not tomorrow or already started', () => {
  renderAt('00:00:00');
  expect(labels()).toEqual(
    expect.arrayContaining(['Next prayer', 'Fajr', 'In 5h 10m']),
  );
  expect(labels()).not.toContain('Started at');
  expect(labels()).not.toContain('Tomorrow');
});

test.each([
  ['05:10:00', 'Fajr', 'Sunrise'],
  ['12:20:00', 'Zohar', 'Asr'],
  ['15:45:00', 'Asr', 'Maghrib'],
  ['18:04:00', 'Maghrib', 'Isha'],
  ['19:25:00', 'Isha', 'Fajr tomorrow'],
])('at %s, %s leads and the deadline is %s', (clock, current, next) => {
  const hero = renderAt(clock);
  expect(labels()).toEqual(
    expect.arrayContaining([
      current,
      'Started at',
      `${next} at ${formatTime12h(hero.nextPrayerAt)}`,
    ]),
  );
});

test('the countdown is concise and only counts seconds in the last five minutes', () => {
  expect(countdownText(15600)).toBe('In 4h 20m');
  expect(countdownText(2050)).toBe('In 35 minutes');
  expect(countdownText(300)).toBe('In 5m 00s');
  expect(countdownText(272)).toBe('In 4m 32s');
  expect(countdownText(0)).toBe('Now');
});

test('Zohar gives way to Asr after the prayer starts without changing the actual countdown', () => {
  renderAt('12:25:00');
  expect(labels()).toEqual(
    expect.arrayContaining(['Next prayer', 'Asr', 'In 3h 20m']),
  );
});

test.each([
  ['03:00:00', 'Fajr'],
  ['08:00:00', 'Zohar'],
  ['13:45:00', 'Asr'],
])(
  'at %s the %s heading and visual time both include the scheduled AM or PM',
  (clock, prayer) => {
    const hero = renderAt(clock);
    const time = formatTime12h(hero.nextPrayerAt);
    const readouts = tree.root
      .findAllByType(Text)
      .filter(
        node =>
          Array.isArray(node.props.children) &&
          typeof node.props.children[0] === 'string',
      );
    expect(readouts).toHaveLength(1);
    const [digits, suffix] = readouts[0].props.children;
    expect(digits + suffix.props.children).toBe(time);
    expect(
      tree.root
        .findAll(node => node.props?.accessibilityRole === 'button')
        .map(node => node.props.accessibilityLabel),
    ).toContain(`Next prayer, ${prayer}, ${time}`);
  },
);
