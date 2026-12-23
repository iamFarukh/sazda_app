import { useMemo } from 'react';
import { usePrayerLocationStore } from '../store/prayerLocationStore';

export type SimpleGeoCoords = { lat: number; lon: number };

/** Passive consumers (including notification schedulers) never request access. */
export function useSimpleGeolocation() {
  const saved = usePrayerLocationStore(s => s.saved);
  const coords = useMemo<SimpleGeoCoords | null>(
    () => saved && { lat: saved.latitude, lon: saved.longitude },
    [saved],
  );
  return { coords };
}
