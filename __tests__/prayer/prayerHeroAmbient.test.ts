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
const at = (time: string) => new Date('2026-12-23T' + time);

test.each([
  ['03:00', 'midnight'],
  ['05:49', 'fajr'],
  ['07:12', 'sunrise'],
  ['08:07', 'morning'],
  ['12:26', 'noon'],
  ['16:03', 'asr'],
  ['17:39', 'sunset'],
  ['19:02', 'isha'],
])('the local schedule at %s gives %s lighting', (clock, period) => {
  expect(solarLight(day, at(clock))?.period).toBe(period);
});

test('sun position uses daylight and respects sunset offsets from Maghrib', () => {
  expect(solarLight(day, at('07:12'))?.sun).toBe(0);
  expect(solarLight(day, at('12:25:30'))?.sun).toBeCloseTo(0.5);
  expect(solarLight(day, at('17:39'))?.sun).toBe(1);
  expect(solarLight(day, at('08:06'))).toMatchObject({
    lightText: false,
    moonVisible: 0,
    sunVisible: 1,
  });
  expect(
    solarLight({ ...day, Sunrise: '08:35' }, at('08:06'))?.sunVisible,
  ).toBe(0);
  expect(solarLight({ ...day, Sunset: '' }, at('17:45'))?.sun).toBe(1);
});

test('lighting interpolates through boundaries including midnight and previews do not change live time', () => {
  const clock = at('23:59:59');
  const live = solarLight(day, clock);
  expect(live?.shade).toBe(solarLight(day, at('00:00'))?.shade);
  expect(solarLight(day, clock, 'Asr')).toEqual(solarLight(day, at(day.Asr)));
  expect(solarLight(day, clock)).toEqual(live);
  expect(solarLight(day, at('17:38:59'))?.horizon).toBe(
    solarLight(day, at('17:39'))?.horizon,
  );
  const intermediate = solarLight(day, at('16:51'))!.night;
  expect(intermediate).toBeGreaterThan(0.04);
  expect(intermediate).toBeLessThan(0.57);
});

test('missing or invalid solar events have a neutral fallback', () => {
  expect(solarLight(null, at('09:00'))).toBeNull();
  expect(solarLight({ ...day, Sunrise: '07:82' }, at('09:00'))).toBeNull();
  expect(solarLight({ ...day, Sunset: '05:00' }, at('09:00'))).toBeNull();
  expect(solarLight({ ...day, Isha: '--:--' }, at('09:00'))).toBeNull();
});
