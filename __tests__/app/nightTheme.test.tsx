import React from 'react';
import { act, create } from 'react-test-renderer';
import { useThemeStore } from '../../src/store/themeStore';
import {
  ThemePaletteContext,
  useResolvedPalette,
  useThemePalette,
} from '../../src/theme/useThemePalette';
import { nightPaper, useSkyNight } from '../../src/theme/skyNightStore';
import { solarLight } from '../../src/utils/prayerHeroAmbient';

const day = {
  Fajr: '05:49',
  Sunrise: '07:12',
  Dhuhr: '12:26',
  Asr: '16:03',
  Sunset: '17:39',
  Maghrib: '17:45',
  Isha: '19:02',
};
const isNight = (time: string) =>
  (solarLight(day, new Date('2026-12-23T' + time))?.night ?? 0) >= nightPaper;

test('the app turns to night after sunset and back before sunrise', () => {
  expect(isNight('12:26')).toBe(false);
  expect(isNight('17:39')).toBe(false);
  expect(isNight('19:02')).toBe(true);
  expect(isNight('03:00')).toBe(true);
  expect(isNight('07:12')).toBe(false);
});

test('the former Light default becomes Auto while explicit choices stay', () => {
  const migrate = useThemeStore.persist.getOptions().migrate!;
  const pick = (preference?: string) =>
    (migrate({ preference }, 0) as { preference: string }).preference;
  expect(pick('light')).toBe('auto');
  expect(pick(undefined)).toBe('auto');
  expect(pick('dark')).toBe('dark');
  expect(pick('system')).toBe('system');
});

test('Auto follows the sky while Light and Dark stay fixed', () => {
  let scheme = '';
  function Probe() {
    scheme = useThemePalette().scheme;
    return null;
  }
  function Root() {
    return (
      <ThemePaletteContext.Provider value={useResolvedPalette()}>
        <Probe />
      </ThemePaletteContext.Provider>
    );
  }
  let tree!: ReturnType<typeof create>;
  act(() => {
    tree = create(<Root />);
  });
  const set = (preference: 'auto' | 'light' | 'dark', night: boolean) =>
    act(() => {
      useThemeStore.setState({ preference });
      useSkyNight.setState({ night });
    });
  set('auto', false);
  expect(scheme).toBe('light');
  set('auto', true);
  expect(scheme).toBe('dark');
  set('light', true);
  expect(scheme).toBe('light');
  set('dark', false);
  expect(scheme).toBe('dark');
  act(() => tree.unmount());
});
