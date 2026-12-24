import axios from 'axios';
import { monthLength, type MonthEvents } from '../utils/hijriCalendar';

type CalendarRow = {
  date: {
    hijri: {
      year: string;
      month: { number: number };
      day: string;
      holidays?: string[];
    };
  };
};

// Aladhan supplies observance names only. Never replace a displayed date
// with the Gregorian date or prayer timestamp returned for Makkah.
export async function fetchMonthEvents(
  year: number,
  month: number,
  signal: AbortSignal,
): Promise<MonthEvents> {
  const { data } = await axios.get<{ code: number; data: CalendarRow[] }>(
    'https://api.aladhan.com/v1/hijriCalendarByCity',
    {
      params: {
        city: 'Makkah',
        country: 'Saudi Arabia',
        calendarMethod: 'UAQ',
        month,
        year,
      },
      timeout: 10000,
      signal,
    },
  );
  if (data.code !== 200 || !Array.isArray(data.data) || !data.data.length) {
    throw new Error('Missing Hijri calendar');
  }
  const events: MonthEvents = {};
  const last = monthLength(year, month);
  for (const row of data.data) {
    const { hijri } = row.date;
    if (Number(hijri.year) !== year || hijri.month.number !== month) {
      throw new Error('Unexpected Hijri month');
    }
    const day = Number(hijri.day);
    if (!Number.isInteger(day) || day < 1 || day > last) {
      throw new Error('Unexpected Hijri day');
    }
    const names = (hijri.holidays ?? [])
      .filter(name => typeof name === 'string')
      .map(name => name.trim())
      .filter(Boolean);
    if (names.length)
      events[day] = [...new Set([...(events[day] ?? []), ...names])];
  }
  return events;
}
