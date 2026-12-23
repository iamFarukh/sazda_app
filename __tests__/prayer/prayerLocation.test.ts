import { Linking, PermissionsAndroid, Platform } from 'react-native';
import { requestDevicePosition } from '../../src/services/location/deviceGeolocation';
import { fetchAndPersistPrayerLocation as locate } from '../../src/services/location/prayerLocationGps';
import { reverseGeocodeCity } from '../../src/services/location/reverseGeocode';
import { usePrayerLocationStore as store } from '../../src/store/prayerLocationStore';

jest.mock('../../src/services/location/deviceGeolocation', () => ({
  requestDevicePosition: jest.fn(),
}));
jest.mock('../../src/services/location/reverseGeocode', () => ({
  reverseGeocodeCity: jest.fn(),
}));

const os = Platform.OS;
const fine = PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION;
const coarse = PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION;
const position = jest.mocked(requestDevicePosition);
const geocode = jest.mocked(reverseGeocodeCity);

beforeEach(() => {
  Object.defineProperty(Platform, 'OS', {
    configurable: true,
    value: 'android',
  });
  store.getState().clear();
  jest.spyOn(PermissionsAndroid, 'check').mockResolvedValue(false);
  jest.spyOn(PermissionsAndroid, 'requestMultiple').mockResolvedValue({
    [fine]: 'denied',
    [coarse]: 'denied',
  } as Awaited<ReturnType<typeof PermissionsAndroid.requestMultiple>>);
  position.mockImplementation(success => success(10, 11, 8));
  geocode.mockResolvedValue({ city: 'Town', countryCode: 'IN' });
});

afterEach(() => {
  Object.defineProperty(Platform, 'OS', { configurable: true, value: os });
  jest.restoreAllMocks();
  jest.clearAllMocks();
});

test('only a deliberate tap prompts, concurrent calls share one dialog and denial stays idle', async () => {
  await locate();
  expect(PermissionsAndroid.requestMultiple).not.toHaveBeenCalled();
  await Promise.all([locate(true), locate(true), locate()]);
  for (let i = 0; i < 10; i++) await locate();
  expect(PermissionsAndroid.requestMultiple).toHaveBeenCalledTimes(1);
  expect(position).not.toHaveBeenCalled();
  expect(store.getState().status).toBe('denied');
});

test('blocked access opens settings only on a tap, then recovers from a grant', async () => {
  const open = jest.spyOn(Linking, 'openSettings').mockResolvedValue();
  jest.mocked(PermissionsAndroid.requestMultiple).mockResolvedValue({
    [fine]: 'never_ask_again',
    [coarse]: 'never_ask_again',
  } as Awaited<ReturnType<typeof PermissionsAndroid.requestMultiple>>);
  await locate(true);
  await locate();
  expect(store.getState().status).toBe('blocked');
  expect(open).not.toHaveBeenCalled();
  await locate(true);
  expect(open).toHaveBeenCalledTimes(1);
  jest.mocked(PermissionsAndroid.check).mockResolvedValue(true);
  await locate();
  expect(store.getState().status).toBe('ready');
  expect(PermissionsAndroid.requestMultiple).toHaveBeenCalledTimes(1);
});

test('fresh fixes skip GPS unless access is reduced, and revocation keeps the last fix', async () => {
  const check = jest.mocked(PermissionsAndroid.check);
  check.mockResolvedValue(true);
  await locate();
  await locate();
  expect(position).toHaveBeenCalledTimes(1);
  expect(store.getState().saved?.approximate).toBe(false);
  check.mockImplementation(async permission => permission === coarse);
  await locate();
  expect(position).toHaveBeenCalledTimes(2);
  expect(store.getState().saved?.approximate).toBe(true);
  check.mockResolvedValue(false);
  await locate();
  expect(store.getState().saved?.city).toBe('Town');
  expect(store.getState().status).toBe('denied');
});

test('a stale fix refreshes and late reverse geocoding cannot replace the new city', async () => {
  let finish!: (name: { city: string; countryCode: string }) => void;
  geocode.mockImplementationOnce(
    () =>
      new Promise(resolve => {
        finish = resolve;
      }),
  );
  jest.mocked(PermissionsAndroid.check).mockResolvedValue(true);
  await locate();
  jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 16 * 60000);
  position.mockImplementationOnce(success => success(20, 21, 300));
  await locate();
  finish({ city: 'Previous city', countryCode: 'US' });
  await Promise.resolve();
  expect(store.getState().saved).toMatchObject({
    latitude: 20,
    city: 'Town',
    countryCode: 'IN',
    approximate: true,
  });
});

test('an offline refresh keeps the city only for a matching location', async () => {
  jest.mocked(PermissionsAndroid.check).mockResolvedValue(true);
  await locate();
  geocode.mockRejectedValue(new Error('Offline'));
  position.mockImplementationOnce(success => success(10.0001, 11, 8));
  await locate(true);
  expect(store.getState().saved?.city).toBe('Town');
  position.mockImplementationOnce(success => success(10, 12, 8));
  await locate(true);
  expect(store.getState().saved?.city).toBe('10.00°, 12.00°');
  expect(store.getState().saved?.countryCode).toBeUndefined();
});

test('location failure exits loading and explicit retry works', async () => {
  jest.mocked(PermissionsAndroid.check).mockResolvedValue(true);
  position.mockImplementationOnce((_, fail) => fail('Timed out', false));
  await locate();
  expect(store.getState()).toMatchObject({
    status: 'error',
    locationError: 'Timed out',
  });
  await locate(true);
  expect(store.getState()).toMatchObject({
    status: 'ready',
    locationError: null,
  });
});

test('unresponsive native provider times out and a late callback cannot clobber a retry', async () => {
  jest.useFakeTimers();
  try {
    jest.mocked(PermissionsAndroid.check).mockResolvedValue(true);
    let late!: Parameters<typeof requestDevicePosition>[0];
    position.mockImplementationOnce(success => {
      late = success;
    });
    const result = locate();
    await jest.advanceTimersByTimeAsync(36000);
    await result;
    expect(store.getState().status).toBe('error');
    await locate(true);
    late(30, 40, 9);
    expect(store.getState().saved?.latitude).toBe(10);
  } finally {
    jest.useRealTimers();
  }
});

test('a zone change bypasses the 15-minute location cache and requests a fresh fix', async () => {
  jest.mocked(PermissionsAndroid.check).mockResolvedValue(true);
  await locate();
  store
    .getState()
    .setSaved({ ...store.getState().saved!, timezoneId: 'other-zone' });
  position.mockImplementationOnce(success => success(25.2048, 55.2708, 8));
  geocode.mockResolvedValueOnce({ city: 'Dubai', countryCode: 'AE' });
  await locate();
  expect(position).toHaveBeenCalledTimes(2);
  expect(position).toHaveBeenLastCalledWith(
    expect.any(Function),
    expect.any(Function),
    false,
    true,
    true,
  );
  expect(store.getState().saved).toMatchObject({
    city: 'Dubai',
    countryCode: 'AE',
  });
});
