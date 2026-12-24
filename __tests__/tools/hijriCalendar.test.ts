import axios from 'axios';
import { fetchMonthEvents } from '../../src/services/hijriCalendarApi';
import { shadowPath } from '../../src/screens/tools/LunarMoon';
import {
  adjacentMonth,
  arabicDigits,
  calendarMonth,
  hijriForDay,
  hijriLabel,
  isWhiteDay,
  monthEvents,
  monthLength,
  moonAge,
  moonCycle,
  moonPhaseName,
  upcomingEvents,
  whiteDayReminder,
} from '../../src/utils/hijriCalendar';

jest.mock('axios', () => ({ get: jest.fn() }));
jest.mock('react-native-svg', () => ({}));
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  default: { createAnimatedComponent: (c: unknown) => c },
}));

test('white day reminders exclude Ramadan and the last day of Tashriq', () => {
  expect(whiteDayReminder(12, 13)).toBe(false);
  expect(whiteDayReminder(12, 14)).toBe(true);
  expect(whiteDayReminder(9, 15)).toBe(false);
  expect(monthEvents(12)[13]).toEqual(['Last day of Tashriq']);
});

test('offline events survive extra names and spelling variants', () => {
  const events = monthEvents(10, { 1: ['Eid ul Fitr', 'Another event'] });
  expect(events[1]).toEqual(['Eid al-Fitr', 'Another event']);
  expect(monthEvents(10)[1]).toEqual(['Eid al-Fitr']);
});

test('the API can have several rows per day but cannot add a 30th day', async () => {
  const signal = new AbortController().signal;
  const row = (day: string, name: string) => ({
    date: {
      hijri: { year: '1448', month: { number: 9 }, day, holidays: [name] },
    },
  });
  const data = [row('29', 'First'), row('29', 'Second')];
  jest.mocked(axios.get).mockResolvedValue({ data: { code: 200, data } });
  expect(monthLength(1448, 9)).toBe(29);
  await expect(fetchMonthEvents(1448, 9, signal)).resolves.toEqual({
    29: ['First', 'Second'],
  });
  data.push(row('30', 'Extra'));
  await expect(fetchMonthEvents(1448, 9, signal)).rejects.toThrow(
    'Unexpected Hijri day',
  );
});

test('Home, Tools and the calendar agree across a Gregorian year boundary', () => {
  const rajab = calendarMonth(1448, 7);
  expect(rajab.range).toBe('10 Dec 2026 – 8 Jan 2027');
  expect(rajab.lead).toBe(4);
  expect(rajab.days[14]).toMatchObject({
    day: 15,
    key: '24-12-2026',
    weekday: 'Thursday',
    gregorian: '24 December 2026',
  });
  expect(hijriLabel('24-12-2026')).toBe('15 Rajab 1448');
  expect(hijriLabel('08-01-2027')).toBe('30 Rajab 1448');
  expect(hijriLabel('09-01-2027')).toBe('1 Sha’ban 1448');
});

test('29- and 30-day months end the day before the next month starts', () => {
  expect(calendarMonth(1447, 9).days).toHaveLength(30);
  expect(calendarMonth(1448, 9).days).toHaveLength(29);
  expect(hijriLabel('18-02-2026')).toBe('1 Ramadan 1447');
  expect(hijriLabel('20-03-2026')).toBe('1 Shawwal 1447');
  for (const year of [1447, 1448]) {
    for (let month = 1; month <= 12; month++) {
      const { days } = calendarMonth(year, month);
      for (const { day, key } of days) {
        expect(hijriForDay(key)).toEqual({ day, month, year });
      }
    }
  }
});

test('browsing crosses Hijri years and stops at the supported table limits', () => {
  expect(adjacentMonth(1447, 12, 1)).toEqual({ year: 1448, month: 1, day: 1 });
  expect(adjacentMonth(1448, 1, -1)).toEqual({ year: 1447, month: 12, day: 1 });
  expect(adjacentMonth(1343, 1, -1)).toBeNull();
  expect(adjacentMonth(1500, 12, 1)).toBeNull();
  expect(calendarMonth(1343, 1).days[0].key).toBe('01-08-1924');
  expect(calendarMonth(1500, 12).days.at(-1)?.key).toBe('16-11-2077');
  for (const invalid of ['31-07-1924', '17-11-2077', '31-02-2026', '']) {
    expect(hijriForDay(invalid)).toBeNull();
  }
});

test('a local sighting a day later shifts dates, months and countdowns', () => {
  expect(hijriLabel('24-12-2026', -1)).toBe('14 Rajab 1448');
  expect(hijriLabel('24-12-2026', 1)).toBe('16 Rajab 1448');
  const later = calendarMonth(1448, 7, -1);
  expect(later.days[0].key).toBe('11-12-2026');
  expect(later.days).toHaveLength(calendarMonth(1448, 7).days.length);
  for (const { day, key } of later.days) {
    expect(hijriForDay(key, -1)).toEqual({ day, month: 7, year: 1448 });
  }
  expect(upcomingEvents('24-12-2026')).toEqual([
    expect.objectContaining({ name: 'Start of Ramadan', days: 46, key: '08-02-2027' }),
    expect.objectContaining({ name: 'Eid al-Fitr', days: 75 }),
    expect.objectContaining({ name: 'Day of Arafah', days: 142 }),
  ]);
  expect(upcomingEvents('24-12-2026', -1)[0]).toMatchObject({
    days: 47,
    key: '09-02-2027',
  });
  expect(upcomingEvents('08-02-2027')[0]).toMatchObject({ days: 0 });
});

test('moon phase follows the lunar month', () => {
  expect(moonPhaseName(moonAge('24-12-2026'))).toBe('Full moon');
  expect(moonPhaseName(moonAge('12-01-2027'))).toBe('Waxing crescent');
  expect(moonCycle(moonAge('24-12-2026'))).toBeCloseTo(0.5, 1);
  expect(arabicDigits(1448)).toBe('١٤٤٨');
  expect(isWhiteDay(13) && isWhiteDay(15) && !isWhiteDay(16)).toBe(true);
});

test('the moon shadow covers the disc at new moon and vanishes at full', () => {
  expect(shadowPath(0, 50, 30)).toBe(
    'M50 20A30 30 0 0 0 50 80A30 30 0 0 0 50 20Z',
  );
  expect(shadowPath(0.5, 50, 30)).toBe(
    'M50 20A30 30 0 0 1 50 80A30 30 0 0 0 50 20Z',
  );
  expect(shadowPath(1.25, 50, 30)).toBe(shadowPath(0.25, 50, 30));
});

test('events use Hijri day numbers, discard duplicates and reject unrelated months', async () => {
  const signal = new AbortController().signal;
  const data = [
    {
      date: {
        hijri: {
          year: '1448',
          month: { number: 1 },
          day: '10',
          holidays: [' Ashura ', 'Ashura', ''],
        },
      },
    },
  ];
  const get = jest.mocked(axios.get);
  get.mockResolvedValue({ data: { code: 200, data } });
  await expect(fetchMonthEvents(1448, 1, signal)).resolves.toEqual({
    10: ['Ashura'],
  });
  expect(get).toHaveBeenCalledWith(
    expect.any(String),
    expect.objectContaining({ signal }),
  );
  await expect(fetchMonthEvents(1448, 2, signal)).rejects.toThrow(
    'Unexpected Hijri month',
  );
});
