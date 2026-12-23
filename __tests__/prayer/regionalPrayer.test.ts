import Geolocation from '@react-native-community/geolocation';
import { Platform } from 'react-native';
import { localDayTimings } from '../../src/features/prayerCalc';
import {
  automatic,
  methods,
  resolveCalculation,
} from '../../src/features/prayerCalc/regional';
import { prayerDayQuery } from '../../src/services/prayerTimesApi';
import { requestDevicePosition } from '../../src/services/location/deviceGeolocation';
import { formatHhmmTo12h } from '../../src/utils/prayerTimesDisplay';

const mockGet = jest.fn();
jest.mock('axios', () => ({
  create: () => ({ get: (...args: unknown[]) => mockGet(...args) }),
}));

const mumbai = { latitude: 18.9322, longitude: 72.8264 };
const day = new Date(2026, 11, 22, 12);

it.each([
  ['in', 'Karachi', 'hanafi'],
  ['BD', 'Karachi', 'hanafi'],
  ['CA', 'ISNA', 'shafi'],
  ['TR', 'Turkey', 'hanafi'],
  ['SA', 'UmmAlQura', 'shafi'],
  ['AE', 'Dubai', 'shafi'],
  ['MY', 'JAKIM', 'shafi'],
  ['ID', 'Kemenag', 'shafi'],
  ['SG', 'Singapore', 'shafi'],
  ['DE', 'MWL', 'shafi'],
])(
  'prefers the country fix for %s over the device zone',
  (country, method, asrMadhab) => {
    expect(resolveCalculation(automatic, country, 'Asia/Tokyo')).toMatchObject({
      method,
      asrMadhab,
    });
  },
);

it('uses the time zone without a country fix and keeps each manual choice independent', () => {
  expect(
    resolveCalculation(automatic, undefined, 'Asia/Calcutta'),
  ).toMatchObject({ method: 'Karachi', asrMadhab: 'hanafi' });
  expect(
    resolveCalculation({ ...automatic, method: 'Egyptian' }, 'IN'),
  ).toMatchObject({ method: 'Egyptian', asrMadhab: 'hanafi' });
  expect(
    resolveCalculation({ ...automatic, asrMadhab: 'hanafi' }, 'AE'),
  ).toMatchObject({ method: 'Dubai', asrMadhab: 'hanafi' });
  expect(
    resolveCalculation({ method: 'MWL', asrMadhab: 'shafi' }, 'IN'),
  ).toMatchObject({ method: 'MWL', asrMadhab: 'shafi' });
});

it('isolates live query caches and sends the selected method and school', async () => {
  const query = (calc: ReturnType<typeof resolveCalculation>) =>
    prayerDayQuery(
      { lat: mumbai.latitude, lon: mumbai.longitude },
      '22-12-2026',
      calc,
    );
  const auto = query(resolveCalculation(automatic, 'IN'));
  const school = query(
    resolveCalculation({ ...automatic, asrMadhab: 'shafi' }, 'IN'),
  );
  const method = query(
    resolveCalculation({ ...automatic, method: 'Dubai' }, 'IN'),
  );
  expect(auto.queryKey).not.toEqual(school.queryKey);
  expect(auto.queryKey).not.toEqual(method.queryKey);
  mockGet.mockResolvedValue({ data: { data: { timings: { Asr: '16:31' } } } });
  await auto.queryFn();
  await school.queryFn();
  await method.queryFn();
  expect(mockGet.mock.calls.map(([, options]) => options.params)).toEqual([
    { ...mumbai, method: 1, school: 1 },
    { ...mumbai, method: 1, school: 0 },
    { ...mumbai, method: 16, school: 1 },
  ]);
});

it('can preview every offered method offline and changes only Asr for Hanafi', () => {
  const names = Object.keys(methods) as (keyof typeof methods)[];
  expect(new Set(names.map(key => methods[key].id)).size).toBe(names.length);
  for (const method of names) {
    const timings = (asrMadhab: 'shafi' | 'hanafi') =>
      localDayTimings(
        day,
        mumbai,
        resolveCalculation({ method, asrMadhab }, 'IN'),
      );
    const standard = timings('shafi');
    const hanafi = timings('hanafi');
    expect(standard).toBeTruthy();
    expect(hanafi).toEqual({ ...standard, Asr: expect.any(String) });
    expect(hanafi!.Asr > standard!.Asr).toBe(true);
  }
});
it('keeps the provider wall clock fixed across device zones', () => {
  expect(formatHhmmTo12h('18:57 (GST)').replace(/\s/g, ' ')).toBe('6:57 PM');
});
it('requests a fresh Android fix for travel and for Refresh, respecting approximate access', () => {
  const os = Platform.OS;
  try {
    Object.defineProperty(Platform, 'OS', {
      value: 'android',
      configurable: true,
    });
    for (const interactive of [true, false]) {
      requestDevicePosition(jest.fn(), jest.fn(), interactive, true, true);
      expect(Geolocation.getCurrentPosition).toHaveBeenLastCalledWith(
        expect.any(Function),
        expect.any(Function),
        expect.objectContaining({ maximumAge: 0, enableHighAccuracy: true }),
      );
    }
    requestDevicePosition(jest.fn(), jest.fn(), true, false);
    expect(Geolocation.getCurrentPosition).toHaveBeenLastCalledWith(
      expect.any(Function),
      expect.any(Function),
      expect.objectContaining({ maximumAge: 0, enableHighAccuracy: false }),
    );
  } finally {
    Object.defineProperty(Platform, 'OS', { value: os, configurable: true });
  }
});
