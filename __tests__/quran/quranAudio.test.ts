import Sound from 'react-native-sound';
import { quranSoundPlayer } from '../../src/services/quran/QuranSoundPlayer';
import { useQuranAudioStore } from '../../src/store/quranAudioStore';
import { zustandStorage } from '../../src/services/storage';

jest.mock('react-native-sound', () => {
  class MockSound {
    static setCategory() {}
    static loads: ((error?: Error) => void)[] = [];
    constructor(_url: string, _path: unknown, complete: (e?: Error) => void) {
      MockSound.loads.push(complete);
    }
    play() {}
    pause() {}
    stop() {}
    release() {}
    getDuration() {
      return 10;
    }
    getCurrentTime(cb: (sec: number) => void) {
      cb(1);
    }
  }
  return MockSound;
});

const loads = (Sound as unknown as { loads: ((e?: Error) => void)[] }).loads;
const state = useQuranAudioStore.getState;
const first = {
  surahNumber: 2,
  ayahNumber: 1,
  surahEnglishName: 'Al-Baqara',
  arabic: 'a',
  audioUrl: 'a',
};
const last = { ...first, ayahNumber: 2, audioUrl: 'b' };
const queue = [first, last];

beforeEach(() => {
  jest.useFakeTimers();
});
afterEach(() => {
  state().stop();
  loads.length = 0;
  jest.restoreAllMocks();
  jest.useRealTimers();
});

test('closing while buffering invalidates late audio and settles the request', async () => {
  const start = state().playAyah(first, queue);
  state().stop();
  await start;
  loads[0]();
  expect(state()).toMatchObject({
    audioUrl: null,
    isPlaying: false,
    isLoading: false,
  });
  expect(quranSoundPlayer.isPlaying()).toBe(false);
});

test('superseded audio callbacks cannot overwrite a newer request', async () => {
  const a = state().playAyah(first, queue);
  const b = state().playAyah(last, queue);
  loads[1]();
  loads[0](new Error('stale failure'));
  await Promise.all([a, b]);
  expect(state()).toMatchObject({
    currentAyahNumber: 2,
    isPlaying: true,
    error: null,
  });
});

test('a failed play retries a fresh load before reporting playback', async () => {
  const start = state().playAyah(first, queue);
  loads[0](new Error('offline'));
  await start;
  expect(state().error).toBeTruthy();
  const retry = state().playAyah(first, queue);
  expect(loads).toHaveLength(2);
  expect(state()).toMatchObject({
    error: null,
    isLoading: true,
    isPlaying: false,
  });
  loads[1]();
  await retry;
  expect(state().isPlaying).toBe(true);
  expect(quranSoundPlayer.isPlaying()).toBe(true);
});

test('a timed-out load is retryable and ignores a late success', async () => {
  const start = state().playAyah(first, queue);
  jest.advanceTimersByTime(15000);
  await start;
  loads[0]();
  expect(state()).toMatchObject({ isPlaying: false, isLoading: false });
  expect(state().error).toBeTruthy();
  state().togglePlayPause();
  expect(loads).toHaveLength(2);
});

test('queue boundaries do not toggle playback and progress does not rewrite settings', async () => {
  const writes = jest.spyOn(zustandStorage!, 'setItem');
  const start = state().playAyah(first, queue);
  loads[0]();
  await start;
  await state().prev();
  expect(state().isPlaying).toBe(true);
  const next = state().next();
  loads[1]();
  await next;
  await state().next();
  expect(state().isPlaying).toBe(true);
  jest.advanceTimersByTime(1500);
  expect(state().progressSec).toBe(1);
  expect(writes).not.toHaveBeenCalled();
  state().setAutoPlayNext(false);
  expect(writes).toHaveBeenCalledTimes(1);
  expect(zustandStorage!.getItem('quran-audio-v1')).toMatchObject({
    state: { autoPlayNext: false },
  });
});
