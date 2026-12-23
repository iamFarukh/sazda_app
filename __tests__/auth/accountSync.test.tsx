import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { deleteDoc, getDocsFromServer, setDoc } from 'firebase/firestore';
import { useSignedInCloudSync } from '../../src/hooks/useSignedInCloudSync';
import { selectAppUnlocked, useAuthStore } from '../../src/store/authStore';
import { signOut as firebaseSignOut } from 'firebase/auth';
import { GoogleSignin } from '@react-native-google-signin/google-signin';
import { useMushafReaderStore } from '../../src/store/mushafReaderStore';
import { useProfileStore } from '../../src/store/profileStore';
import { useQuranProgressStore } from '../../src/store/quranProgressStore';
import { usePrayerTrackerStore } from '../../src/store/prayerTrackerStore';
import { useTasbeehStore } from '../../src/store/tasbeehStore';
import { useZakatStore } from '../../src/store/zakatStore';
import { longestFajrStreak } from '../../src/utils/prayerTrackerStats';
import { mmkv } from '../../src/services/storage';
import { hydrateSignedInUserFromCloud } from '../../src/services/firebase/syncQuranProgress';
import {
  readUserBookmarks,
  writeUserProfileExtras,
  writeUserQuranProgress,
} from '../../src/services/firebase/userDocument';
import { pushAllZakatForUser } from '../../src/services/firebase/zakatFirestore';
import { flushZakatCloudSync } from '../../src/services/firebase/zakatCloudSync';
import {
  flushPrayerCloudSync,
  pullAndMergePrayer,
} from '../../src/services/firebase/prayerTrackerCloudSync';

jest.mock('../../src/config/firebasePublic', () => ({
  isFirebaseConfigured: () => true,
}));
jest.mock('../../src/services/configureNativeGoogleSignIn', () => ({}));
jest.mock('../../src/services/quran/QuranSoundPlayer', () => ({
  quranSoundPlayer: { stop: jest.fn(), setListeners: jest.fn() },
}));
jest.mock('../../src/services/firebase/client', () => ({
  getFirebaseDb: () => ({}),
  getFirebaseApp: () => ({}),
  getFirebaseAuth: () => ({}),
}));
jest.mock('../../src/services/firebase/userDocument', () => ({
  readUserDocument: jest.fn(async () => null),
  readUserBookmarks: jest.fn(async () => []),
  writeUserBookmark: jest.fn(async () => {}),
  writeUserProfileBasics: jest.fn(async () => {}),
  writeUserProfileExtras: jest.fn(async () => {}),
  writeUserQuranProgress: jest.fn(async () => {}),
}));
jest.mock('../../src/services/firebase/zakatFirestore', () => ({
  pushAllZakatForUser: jest.fn(async () => {}),
}));
jest.mock('firebase/firestore', () => ({
  doc: (_db: unknown, ...parts: string[]) => parts.join('/'),
  collection: jest.fn(),
  getDocsFromServer: jest.fn(async () => ({ docs: [] })),
  setDoc: jest.fn(async () => {}),
  deleteField: () => 'DELETE_FIELD',
  deleteDoc: jest.fn(async () => {}),
}));

const date = '2026-12-22';
const user = (uid: string) => ({
  uid,
  email: null,
  photoURL: null,
  displayName: uid,
});
const enter = (uid: string) =>
  useAuthStore.getState().setAuthFromFirebaseListener(user(uid));
const quran = useQuranProgressStore.getState;
const tracker = usePrayerTrackerStore.getState;
const zakat = useZakatStore.getState;

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
});

afterEach(async () => {
  await useAuthStore.getState().signOut();
  jest.useRealTimers();
});

it('isolates accounts, restores the returning owner and never claims unowned records', async () => {
  const legacy = JSON.stringify({
    state: { lastRead: { surahNumber: 4, ayahNumber: 2 } },
  });
  mmkv.set('sazda-quran-progress', legacy);
  enter('A');
  expect(quran().lastRead).toBeNull();
  quran().setLastRead(2, 255);
  quran().addBookmark(2, 255);
  useMushafReaderStore.getState().setLastReadPage(45);
  useProfileStore.getState().setTagline('Private');
  useTasbeehStore.getState().tap();
  tracker().markPrayer(date, 'Fajr', 'prayed');
  const cycle = {
    label: 'Test',
    year: 2026,
    startDateIso: date,
    totalZakatPaise: 10000,
  };
  const cycleId = zakat().createCycle(cycle);
  zakat().addPayment({
    cycleId,
    amountPaise: 1000,
    paidAtIso: date,
    category: 'other',
    note: 'A only',
  });
  await useAuthStore.getState().signOut();
  expect(quran().lastRead).toBeNull();
  enter('B');
  await hydrateSignedInUserFromCloud('B', user('B'));
  expect(quran().bookmarks).toHaveLength(0);
  expect(quran().lastRead).toBeNull();
  expect(writeUserQuranProgress).not.toHaveBeenCalled();
  expect(useMushafReaderStore.getState().lastReadPage).toBe(1);
  expect(useProfileStore.getState().tagline).not.toBe('Private');
  expect(useTasbeehStore.getState().currentCount).toBe(0);
  expect(tracker().byDay).toEqual({});
  zakat().createCycle(cycle);
  flushZakatCloudSync();
  jest.advanceTimersByTime(3000);
  expect(pushAllZakatForUser).toHaveBeenCalledTimes(1);
  expect(pushAllZakatForUser).toHaveBeenCalledWith(
    'B',
    [expect.any(Object)],
    [],
  );
  expect(setDoc).not.toHaveBeenCalled();
  enter('A');
  expect(quran().lastRead?.ayahNumber).toBe(255);
  expect(quran().isBookmarked(2, 255)).toBe(true);
  expect(Object.values(zakat().paymentsById)[0].note).toBe('A only');
  expect(tracker().byDay[date].Fajr).toBe('prayed');
  expect(useTasbeehStore.getState().currentCount).toBe(1);
  expect(useMushafReaderStore.getState().lastReadPage).toBe(45);
  expect(mmkv.getString('sazda-quran-progress')).toEqual(legacy);
});

it('keeps a dev guest local and separate across sign-out and Google sessions', async () => {
  const auth = useAuthStore.getState;
  auth().signInAsGuest();
  auth().setAuthFromFirebaseListener(null);
  expect(selectAppUnlocked(auth())).toBe(true);
  quran().setLastRead(3, 12);
  await auth().signOut();
  expect(selectAppUnlocked(auth())).toBe(false);
  expect(GoogleSignin.signOut).not.toHaveBeenCalled();
  expect(firebaseSignOut).not.toHaveBeenCalled();
  enter('signed-in');
  auth().signInAsGuest();
  expect(auth().guestSession).toBe(false);
  expect(quran().lastRead).toBeNull();
  quran().setLastRead(1, 3);
  jest
    .mocked(GoogleSignin.signOut)
    .mockRejectedValueOnce(new Error('Native error'));
  await auth().signOut();
  expect(firebaseSignOut).toHaveBeenCalledTimes(1);
  expect(selectAppUnlocked(auth())).toBe(false);
  auth().signInAsGuest();
  expect(quran().lastRead?.ayahNumber).toBe(12);
});

it('never retains previous data after an unreadable account cache', () => {
  enter('source');
  quran().setLastRead(2, 255);
  mmkv.set('sazda-quran-progress:user:broken', '{');
  enter('broken');
  expect(quran().lastRead).toBeNull();
  enter('source');
  expect(quran().lastRead?.ayahNumber).toBe(255);
});

it('does not sign a new account out when native sign-out finishes late', async () => {
  enter('departing');
  const pending = useAuthStore.getState().signOut();
  enter('arriving');
  await pending;
  expect(firebaseSignOut).not.toHaveBeenCalled();
  expect(useAuthStore.getState().firebaseUser?.uid).toBe('arriving');
});

it('discards delayed responses even if the previous UID signs in again', async () => {
  enter('slow');
  jest.mocked(readUserBookmarks).mockImplementationOnce(async () => {
    enter('other');
    enter('slow');
    return [{ surahNumber: 2, ayahNumber: 1, createdAt: 1 }];
  });
  await hydrateSignedInUserFromCloud('slow', user('slow'));
  expect(quran().bookmarks).toEqual([]);
});

it('settles a Quran edit after one write without scheduling more on acknowledgement', async () => {
  enter('reader');
  function Sync() {
    useSignedInCloudSync();
    return null;
  }
  let view!: renderer.ReactTestRenderer;
  await act(async () => {
    view = renderer.create(<Sync />);
  });
  const timers = jest.spyOn(globalThis, 'setTimeout');
  quran().setLastRead(3, 4);
  for (let i = 0; i < 5; i++) {
    await act(async () => {
      jest.advanceTimersByTime(4500);
    });
  }
  expect(writeUserQuranProgress).toHaveBeenCalledTimes(1);
  expect(writeUserProfileExtras).not.toHaveBeenCalled();
  expect(quran().lastFirestoreWriteMs).toBeGreaterThan(0);
  const writesQueued = timers.mock.calls.filter(([, ms]) => ms === 4500).length;
  timers.mockRestore();
  expect(writesQueued).toBe(1);
  await act(async () => {
    view.unmount();
  });
});

it('deletes individual marks and whole dates, preserving unrelated remote prayers', async () => {
  enter('tracker');
  tracker().markPrayer(date, 'Fajr', 'prayed');
  tracker().markPrayer(date, 'Asr', 'missed');
  await flushPrayerCloudSync();
  tracker().markPrayer(date, 'Fajr', 'clear');
  await flushPrayerCloudSync();
  expect(setDoc).toHaveBeenLastCalledWith(
    'users/tracker/prayerTracker/' + date,
    { Fajr: 'DELETE_FIELD' },
    { merge: true },
  );
  expect(tracker().byDay[date]).toEqual({ Asr: 'missed' });
  tracker().resetDay(date);
  await flushPrayerCloudSync();
  expect(deleteDoc).toHaveBeenCalledWith('users/tracker/prayerTracker/' + date);
  expect(tracker().pending).toEqual({});
  // A second device with yesterday's copy observes a successful empty server response.
  tracker().mergeFromRemote({ [date]: { Fajr: 'prayed' } });
  await pullAndMergePrayer('tracker', true);
  expect(tracker().byDay).toEqual({});
});

it('keeps offline resets after rehydration, and retries without resurrecting stale marks', async () => {
  enter('offline');
  tracker().resetDay(date);
  jest.mocked(deleteDoc).mockRejectedValueOnce(new Error('offline'));
  await flushPrayerCloudSync();
  enter('unrelated');
  enter('offline');
  tracker().mergeFromRemote({ [date]: { Fajr: 'prayed' } });
  expect(tracker().byDay).toEqual({});
  tracker().markPrayer(date, 'Isha', 'prayed');
  await flushPrayerCloudSync();
  expect(setDoc).toHaveBeenLastCalledWith(
    'users/offline/prayerTracker/' + date,
    { Isha: 'prayed' },
  );
  expect(tracker().pending).toEqual({});
  jest.mocked(getDocsFromServer).mockRejectedValueOnce(new Error('offline'));
  await pullAndMergePrayer('offline', true);
  expect(tracker().byDay[date]).toEqual({ Isha: 'prayed' });
});

it('counts only consecutive prayed Fajr marks, including across month boundaries', () => {
  expect(longestFajrStreak({})).toBe(0);
  expect(
    longestFajrStreak({
      '2026-02-01': { Fajr: 'prayed' },
      '2026-01-31': { Fajr: 'prayed' },
      '2026-02-02': { Fajr: 'missed' },
      '2026-02-03': { Fajr: 'prayed' },
      '2026-02-05': { Fajr: 'prayed' },
    }),
  ).toBe(2);
});
