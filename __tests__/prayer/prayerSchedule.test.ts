import { computePrayerHeroState } from '../../src/utils/prayerSchedule';
import { headingDelta, isQiblaAligned } from '../../src/utils/qiblaBearing';

const today = {
  Fajr: '05:12',
  Sunrise: '06:30',
  Dhuhr: '12:15',
  Asr: '15:25',
  Sunset: '17:50',
  Maghrib: '17:51',
  Isha: '19:23',
};
const tomorrow = { ...today, Fajr: '05:13' };

test('sunrise waiting period ends before the next prayer', () => {
  const hero = computePrayerHeroState(
    new Date(2026, 11, 22, 6, 35),
    today,
    tomorrow,
  );
  expect(hero.waitRemainingMs).toBe(15 * 60000);
  expect(hero.headlineTime).toEqual(new Date(2026, 11, 22, 6, 50));
  expect(hero.currentSalahRow).toBeNull();
  expect(hero.countdownTargetRow).toBe('Dhuhr');
  expect(hero.nextPrayerAt).toEqual(new Date(2026, 11, 22, 12, 15));
  expect(hero.countdownMs).toBe(340 * 60000);
});

test('Fajr has one clock and countdown on either side of midnight', () => {
  const before = computePrayerHeroState(
    new Date(2026, 11, 22, 20),
    today,
    tomorrow,
  );
  const after = computePrayerHeroState(
    new Date(2026, 11, 23, 0),
    tomorrow,
    tomorrow,
    today,
  );
  expect(before.nextDay).toBe(true);
  expect(before.nextPrayerAt).toEqual(new Date(2026, 11, 23, 5, 13));
  expect(before.countdownMs).toEqual(553 * 60000);
  expect(after.nextDay).toBeFalsy();
  expect(after.nextPrayerAt).toEqual(before.nextPrayerAt);
  expect(after.countdownMs).toEqual(313 * 60000);
});

test('heading follows the short arc through north', () => {
  expect(headingDelta(1, 359)).toBe(2);
  expect(headingDelta(359, 1)).toBe(-2);
});

test('alignment cues occur only when entering the threshold, with room for jitter', () => {
  let aligned = false;
  const entries: number[] = [];
  for (const angle of [8, 2.5, 2.7, 1.5, -4.5, -2, -5, -1]) {
    const next = isQiblaAligned(angle, aligned);
    if (next && !aligned) entries.push(angle);
    aligned = next;
  }
  expect(entries).toEqual([2.5, -1]);
  expect(isQiblaAligned(null, true)).toBe(false);
});
