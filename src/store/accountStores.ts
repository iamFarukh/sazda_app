import { activeUserId, beginAccountSession } from '../services/accountScope';
import { setPrayerSyncUser } from '../services/firebase/prayerTrackerCloudSync';
import { setTasbeehSyncUser } from '../services/firebase/tasbeehCloudSync';
import { setZakatSyncUser } from '../services/firebase/zakatCloudSync';
import { useMushafReaderStore } from './mushafReaderStore';
import { usePrayerTrackerStore } from './prayerTrackerStore';
import { useProfileStore } from './profileStore';
import { useQuranAudioStore } from './quranAudioStore';
import { useQuranProgressStore } from './quranProgressStore';
import { useTasbeehStore } from './tasbeehStore';
import { useZakatStore } from './zakatStore';

// MMKV hydration is synchronous. Merge into the pristine defaults, never the
// previous account, including when the destination has no stored data yet.
function restore<T extends object>(store: {
  getInitialState(): T;
  setState(state: NoInfer<T>, replace: true): unknown;
  persist: {
    hasHydrated(): boolean;
    setOptions(options: { merge: (saved: unknown) => T }): void;
    rehydrate(): Promise<void> | void;
  };
}) {
  store.persist.setOptions({
    merge: saved => Object.assign({}, store.getInitialState(), saved),
  });
  store.persist.rehydrate();
  // Zustand catches invalid JSON internally and would retain the previous
  // user's entire state. A failed synchronous load must instead fail closed.
  if (!store.persist.hasHydrated()) {
    store.setState(store.getInitialState(), true);
  }
}

export function switchAccount(uid: string | null) {
  if (activeUserId() === uid) return;
  useQuranAudioStore.getState().stop();
  beginAccountSession(uid);
  restore(useProfileStore);
  restore(useQuranProgressStore);
  restore(useMushafReaderStore);
  restore(usePrayerTrackerStore);
  restore(useTasbeehStore);
  restore(useZakatStore);
  setPrayerSyncUser(uid);
  setTasbeehSyncUser(uid);
  setZakatSyncUser(uid);
}
