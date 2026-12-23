import type {
  PrayerAsrMadhab,
  PrayerCalcConfig,
  PrayerCalcMethod,
} from '../prayerTimesCache/types';

// IDs correspond to https://api.aladhan.com/v1/methods. Persist names, not
// positions in this list, so rearranging the picker can't change a schedule.
export const methods = {
  Karachi: { id: 1, name: 'Karachi', detail: 'University of Islamic Sciences' },
  MWL: { id: 3, name: 'Muslim World League', detail: 'International' },
  ISNA: { id: 2, name: 'ISNA', detail: 'Islamic Society of North America' },
  UmmAlQura: { id: 4, name: 'Umm al-Qura', detail: 'Makkah, Saudi Arabia' },
  Egyptian: {
    id: 5,
    name: 'Egyptian General Authority',
    detail: 'Egyptian General Authority of Survey',
  },
  Dubai: { id: 16, name: 'Dubai', detail: 'United Arab Emirates' },
  Qatar: { id: 10, name: 'Qatar', detail: 'Qatar' },
  Kuwait: { id: 9, name: 'Kuwait', detail: 'Kuwait' },
  Singapore: { id: 11, name: 'MUIS', detail: 'Singapore' },
  JAKIM: { id: 17, name: 'JAKIM', detail: 'Malaysia' },
  Kemenag: { id: 20, name: 'Kemenag', detail: 'Indonesia' },
  Turkey: { id: 13, name: 'Diyanet', detail: 'Türkiye' },
  Tehran: { id: 7, name: 'Tehran', detail: 'University of Tehran' },
  France: { id: 12, name: 'UOIF', detail: 'France' },
  Russia: { id: 14, name: 'Spiritual Administration', detail: 'Russia' },
  Algeria: { id: 19, name: 'Algeria', detail: 'Algeria' },
  Morocco: { id: 21, name: 'Morocco', detail: 'Morocco' },
  Tunisia: { id: 18, name: 'Tunisia', detail: 'Tunisia' },
  MoonsightingCommittee: {
    id: 15,
    name: 'Moonsighting Committee',
    detail: 'Worldwide',
  },
} satisfies Record<
  PrayerCalcMethod,
  { id: number; name: string; detail: string }
>;

export type PrayerPreferences = {
  method: PrayerCalcMethod | 'auto';
  asrMadhab: PrayerAsrMadhab | 'auto';
};
export const automatic: PrayerPreferences = {
  method: 'auto',
  asrMadhab: 'auto',
};
export const schools = { hanafi: 'Hanafi', shafi: 'Standard' };

// Regional starting points, not an inference about a person's faith.
// Only fall back to the device zone when a country fix is unavailable.
const regions: Record<string, PrayerCalcMethod> = {
  IN: 'Karachi',
  PK: 'Karachi',
  BD: 'Karachi',
  AF: 'Karachi',
  NP: 'Karachi',
  LK: 'Karachi',
  CA: 'ISNA',
  US: 'ISNA',
  SA: 'UmmAlQura',
  EG: 'Egyptian',
  AE: 'Dubai',
  QA: 'Qatar',
  KW: 'Kuwait',
  SG: 'Singapore',
  TR: 'Turkey',
  IR: 'Tehran',
  MY: 'JAKIM',
  ID: 'Kemenag',
  FR: 'France',
  RU: 'Russia',
  DZ: 'Algeria',
  MA: 'Morocco',
  TN: 'Tunisia',
};
const hanafiRegions = new Set([
  'IN',
  'PK',
  'BD',
  'AF',
  'NP',
  'TR',
  'UZ',
  'TJ',
  'KZ',
  'KG',
  'TM',
]);
const zones: Record<string, string> = {
  'Asia/Kolkata': 'IN',
  'Asia/Calcutta': 'IN',
  'Asia/Karachi': 'PK',
  'Asia/Dhaka': 'BD',
  'Asia/Kabul': 'AF',
  'Asia/Kathmandu': 'NP',
  'Asia/Katmandu': 'NP',
  'Asia/Colombo': 'LK',
  'Asia/Riyadh': 'SA',
  'Africa/Cairo': 'EG',
  'Asia/Dubai': 'AE',
  'Asia/Qatar': 'QA',
  'Asia/Kuwait': 'KW',
  'Asia/Singapore': 'SG',
  'Europe/Istanbul': 'TR',
  'Asia/Tehran': 'IR',
  'Asia/Kuala_Lumpur': 'MY',
  'Asia/Jakarta': 'ID',
  'Europe/Paris': 'FR',
  'Europe/Moscow': 'RU',
  'Africa/Algiers': 'DZ',
  'Africa/Casablanca': 'MA',
  'Africa/Tunis': 'TN',
  'America/New_York': 'US',
  'America/Chicago': 'US',
  'America/Los_Angeles': 'US',
  'America/Denver': 'US',
  'America/Toronto': 'CA',
  'America/Vancouver': 'CA',
};
export function resolveCalculation(
  preferences: PrayerPreferences,
  countryCode?: string,
  zone?: string,
): PrayerCalcConfig {
  const country =
    countryCode?.toUpperCase() ||
    zones[zone ?? Intl.DateTimeFormat().resolvedOptions().timeZone];
  const { method, asrMadhab } = preferences;
  return {
    method:
      method !== 'auto' && Object.prototype.hasOwnProperty.call(methods, method)
        ? method
        : regions[country] ?? 'MWL',
    asrMadhab:
      asrMadhab === 'hanafi' || asrMadhab === 'shafi'
        ? asrMadhab
        : hanafiRegions.has(country)
        ? 'hanafi'
        : 'shafi',
    highLatitudeRule: 'middleOfTheNight',
    offsetsMin: {},
  };
}
export const calculationKey = (calc: PrayerCalcConfig) =>
  `${calc.method}/${calc.asrMadhab}`;
