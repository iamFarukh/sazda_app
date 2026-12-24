import { gregorianToHijri, hijriToGregorian } from '@tabby_ai/hijri-converter';
import { dayjs } from './dayjs';

export const HIJRI_MONTHS = [
  'Muharram',
  'Safar',
  'Rabi al-Awwal',
  'Rabi al-Thani',
  'Jumada al-Ula',
  'Jumada al-Thani',
  'Rajab',
  'Sha’ban',
  'Ramadan',
  'Shawwal',
  'Dhul Qadah',
  'Dhul Hijjah',
];

export const HIJRI_MONTHS_AR = [
  'محرم',
  'صفر',
  'ربيع الأول',
  'ربيع الآخر',
  'جمادى الأولى',
  'جمادى الآخرة',
  'رجب',
  'شعبان',
  'رمضان',
  'شوال',
  'ذو القعدة',
  'ذو الحجة',
];

export type HijriDate = { year: number; month: number; day: number };

// A local moon sighting can begin each month a day before or after
// Umm al-Qura. The offset is added to the Umm al-Qura date.
export type HijriOffset = -1 | 0 | 1;

const DAY = 86400000;
const SYNODIC = 29.530588853;
const NEW_MOON = Date.UTC(2000, 0, 6, 18, 14);

export function arabicDigits(value: number) {
  return String(value).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);
}

function parseKey(dateKey: string) {
  const [day, month, year] = dateKey.split('-').map(Number);
  const date = dayjs(new Date(year, month - 1, day, 12));
  return date.format('DD-MM-YYYY') === dateKey ? date : null;
}

// Home, Tools and the calendar all use the device's civil day, not UTC or
// the prayer API's timestamp for a different city.
export function hijriForDay(
  dateKey: string,
  offset: HijriOffset = 0,
): HijriDate | null {
  const date = parseKey(dateKey)?.add(offset, 'day');
  if (!date) return null;
  try {
    return gregorianToHijri({
      day: date.date(),
      month: date.month() + 1,
      year: date.year(),
    });
  } catch {
    // The Umm al-Qura tables cover 1343–1500 AH.
    return null;
  }
}

export function hijriLabel(dateKey: string, offset: HijriOffset = 0) {
  const date = hijriForDay(dateKey, offset);
  return date && `${date.day} ${HIJRI_MONTHS[date.month - 1]} ${date.year}`;
}

export function adjacentMonth(year: number, month: number, step: -1 | 1) {
  const index = year * 12 + month - 1 + step;
  const nextYear = Math.floor(index / 12);
  if (nextYear < 1343 || nextYear > 1500) return null;
  return { year: nextYear, month: (index % 12) + 1, day: 1 };
}

function startOfMonth(year: number, month: number, offset: HijriOffset) {
  const g = hijriToGregorian({ year, month, day: 1 });
  // Noon avoids skipped local hours around daylight-saving transitions.
  return dayjs(new Date(g.year, g.month - 1, g.day, 12)).subtract(
    offset,
    'day',
  );
}

// Mean lunar age in days on the evening the Hijri day begins. Accurate to
// within about a day, which is enough to draw the phase.
export function moonAge(dateKey: string) {
  const date = parseKey(dateKey);
  if (!date) return 0;
  const evening = date.hour(19).valueOf();
  const age = ((evening - NEW_MOON) / DAY) % SYNODIC;
  return age < 0 ? age + SYNODIC : age;
}

export const moonCycle = (age: number) => age / SYNODIC;

export function moonPhaseName(age: number) {
  if (age < 1.2 || age > SYNODIC - 1.2) return 'New moon';
  if (age < 6.6) return 'Waxing crescent';
  if (age < 8.4) return 'First quarter';
  if (age < 13.8) return 'Waxing gibbous';
  if (age < 15.8) return 'Full moon';
  if (age < 21.2) return 'Waning gibbous';
  if (age < 23) return 'Last quarter';
  return 'Waning crescent';
}

// The lunar dates and the optional fasting reminder are distinct.
export const isWhiteDay = (day: number) => day >= 13 && day <= 15;

export function whiteDayReminder(month: number, day: number) {
  return isWhiteDay(day) && month !== 9 && !(month === 12 && day === 13);
}

export function monthLength(year: number, month: number) {
  const next = adjacentMonth(year, month, 1);
  if (!next) return 30;
  return startOfMonth(next.year, next.month, 0).diff(
    startOfMonth(year, month, 0),
    'day',
  );
}

export function calendarMonth(
  year: number,
  month: number,
  offset: HijriOffset = 0,
) {
  const first = startOfMonth(year, month, offset);
  const length = monthLength(year, month);
  const days = Array.from({ length }, (_, i) => {
    const date = first.add(i, 'day');
    return {
      day: i + 1,
      key: date.format('DD-MM-YYYY'),
      weekday: date.format('dddd'),
      friday: date.day() === 5,
      gregorian: date.format('D MMMM YYYY'),
      short: date.date() === 1 ? date.format('D MMM') : date.format('D'),
    };
  });
  const last = first.add(length - 1, 'day');
  const from = first.format(
    first.year() === last.year() ? 'D MMM' : 'D MMM YYYY',
  );
  return {
    name: HIJRI_MONTHS[month - 1],
    arabic: HIJRI_MONTHS_AR[month - 1],
    days,
    lead: first.day(),
    range: `${from} – ${last.format('D MMM YYYY')}`,
  };
}

export type CalendarMonth = ReturnType<typeof calendarMonth>;
export type MonthEvents = Record<number, string[]>;

// A small offline set of fixed Hijri observances, not predictions of sightings.
export const offlineEvents: Record<number, MonthEvents> = {
  1: { 1: ['Islamic New Year'], 10: ['Ashura'] },
  9: { 1: ['Start of Ramadan'] },
  10: { 1: ['Eid al-Fitr'] },
  12: {
    9: ['Day of Arafah'],
    10: ['Eid al-Adha'],
    11: ['Days of Tashriq begin'],
    12: ['Days of Tashriq'],
    13: ['Last day of Tashriq'],
  },
};

// Aladhan sometimes uses a different spelling for the same observance.
// Keep the offline name first and include other distinct observances.
export function monthEvents(month: number, remote?: MonthEvents): MonthEvents {
  const merged = { ...offlineEvents[month] };
  if (!remote) return merged;
  const normalize = (name: string) =>
    name
      .toLowerCase()
      .replace(/[\s'’.-]/g, '')
      .replace(/eid(?:al|ul)/, 'eid')
      .replace('ramadhan', 'ramadan');
  for (const [key, names] of Object.entries(remote)) {
    const day = Number(key);
    const values = new Map<string, string>();
    for (const name of [...(merged[day] ?? []), ...names]) {
      const id = normalize(name) || name;
      if (!values.has(id)) values.set(id, name);
    }
    if (values.size) merged[day] = Array.from(values.values());
  }
  return merged;
}

export type UpcomingEvent = HijriDate & {
  name: string;
  key: string;
  days: number;
  gregorian: string;
};

export function upcomingEvents(
  todayKey: string,
  offset: HijriOffset = 0,
  limit = 3,
): UpcomingEvent[] {
  const today = hijriForDay(todayKey, offset);
  const base = parseKey(todayKey);
  if (!today || !base) return [];
  const found: UpcomingEvent[] = [];
  let cursor: HijriDate | null = today;
  for (let i = 0; i < 13 && cursor && found.length < limit; i++) {
    const { year, month } = cursor;
    const marks = offlineEvents[month] ?? {};
    for (const day of Object.keys(marks)
      .map(Number)
      .sort((a, b) => a - b)) {
      if (i === 0 && day < today.day) continue;
      const g = hijriToGregorian({ year, month, day });
      const date = dayjs(new Date(g.year, g.month - 1, g.day, 12)).subtract(
        offset,
        'day',
      );
      found.push({
        year,
        month,
        day,
        name: marks[day][0],
        key: date.format('DD-MM-YYYY'),
        days: Math.round(date.diff(base, 'day', true)),
        gregorian: date.format('ddd, D MMM'),
      });
      if (found.length === limit) break;
    }
    cursor = adjacentMonth(year, month, 1);
  }
  return found;
}
