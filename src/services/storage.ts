import { createMMKV } from 'react-native-mmkv';
import { createJSONStorage } from 'zustand/middleware';
import { accountStorageKey } from './accountScope';

export const mmkv = createMMKV({ id: 'sazda' });

// Legacy unscoped records have no trustworthy owner. Preserve them on disk,
// but don't implicitly assign them to the next person who signs in.
const personalStores = new Set([
  'sazda-profile',
  'sazda-quran-progress',
  'mushaf-reader-v1',
  'sazda-prayer-tracker',
  'sazda-tasbeeh',
  'sazda-zakat',
]);

function key(name: string) {
  return personalStores.has(name) ? accountStorageKey(name) : name;
}

export const zustandStorage = createJSONStorage(() => ({
  getItem: (name: string) => mmkv.getString(key(name)) ?? null,
  setItem: (name: string, value: string) => mmkv.set(key(name), value),
  removeItem: (name: string) => mmkv.remove(key(name)),
}));
