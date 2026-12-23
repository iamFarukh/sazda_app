import { methods, calculationKey } from '../features/prayerCalc/regional';
import type { PrayerCalcConfig } from '../features/prayerTimesCache/types';
import axios from 'axios';

const client = axios.create({
  baseURL: 'https://api.aladhan.com/v1',
  timeout: 20_000,
});

/** Timings we use (24-hour strings from API, local wall time for the location). */
export type PrayerTimingsDay = {
  Fajr: string;
  Sunrise: string;
  Dhuhr: string;
  Asr: string;
  Sunset: string;
  Maghrib: string;
  Isha: string;
};

type TimingsResponse = {
  data: { timings: PrayerTimingsDay };
};

export function prayerDayQuery(
  coords: { lat: number; lon: number } | null,
  date: string,
  calc: PrayerCalcConfig,
  enabled = true,
) {
  return {
    queryKey: [
      'prayerTimes',
      coords?.lat,
      coords?.lon,
      date,
      calculationKey(calc),
    ],
    enabled: !!coords && enabled,
    queryFn: () => fetchPrayerTimings(coords!.lat, coords!.lon, date, calc),
    staleTime: 15 * 60_000,
  };
}

export async function fetchPrayerTimings(
  latitude: number,
  longitude: number,
  dateDdMmYyyy: string,
  calc: PrayerCalcConfig,
): Promise<PrayerTimingsDay> {
  const { data } = await client.get<TimingsResponse>(
    `/timings/${dateDdMmYyyy}`,
    {
      params: {
        latitude,
        longitude,
        method: methods[calc.method].id,
        school: calc.asrMadhab === 'hanafi' ? 1 : 0,
      },
    },
  );
  if (!data?.data?.timings) {
    throw new Error('Invalid prayer times response');
  }
  return data.data.timings;
}
