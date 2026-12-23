import { cachedCatalog } from '../../src/services/quran/catalog';
import axios from 'axios';
import { JUZ_START, juzForAyah } from '../../src/data/juzBoundaries';
import { SURAH_AYAH_COUNTS } from '../../src/data/surahAyahCounts';
import { parseAyahReference, matchesSurah } from '../../src/services/quran/search';
import {
  fetchSurahReaderData,
  fetchRecitationUrls,
} from '../../src/services/quranApi';
import { useQuranProgressStore } from '../../src/store/quranProgressStore';
import {
  createEmptyManifest,
  isSurahFullyOffline,
  countCompleteSurahs,
} from '../../src/services/offlineQuran/manifest';

jest.mock('../../src/services/firebase/userDocument', () => ({}));
jest.mock('react-native-fs', () => ({ DocumentDirectoryPath: '/tmp' }));
jest.mock('axios', () => {
  const get = jest.fn();
  return { create: () => ({ get }), get };
});

test('all verse positions agree with the same ordered Juz starts as the picker', () => {
  let expected = 0;
  const mismatches: string[] = [];
  SURAH_AYAH_COUNTS.forEach((count, index) => {
    const surah = index + 1;
    for (let ayah = 1; ayah <= count; ayah++) {
      const next = JUZ_START[expected];
      if (next && next.surah === surah && next.ayah === ayah) expected++;
      if (juzForAyah(surah, ayah) !== expected)
        mismatches.push(`${surah}:${ayah}`);
    }
  });
  expect(expected).toBe(30);
  expect(mismatches).toEqual([]);
});

test('verse lookup matches only a valid chapter and ayah', () => {
  const meta = {
    number: 2,
    name: 'البقرة',
    englishName: 'Al-Baqara',
    englishNameTranslation: 'The Cow',
    numberOfAyahs: 286,
    revelationType: 'Medinan',
  };
  expect(parseAyahReference(' 2 : 255 ')).toEqual({ surah: 2, ayah: 255 });
  expect(matchesSurah(meta, '2:255')).toBe(true);
  expect(matchesSurah(meta, 'cow')).toBe(true);
  expect(matchesSurah(meta, '1:2')).toBe(false);
  for (const q of ['0:1', '2:0', '2:287', '115:1', '2:255foo'])
    expect(parseAyahReference(q)).toBeNull();
});

test('last-read position and recents move together, retaining per-chapter positions', () => {
  const state = useQuranProgressStore.getState;
  expect(state().surahReaderTheme).toBeNull();
  state().setLastRead(2, 142);
  state().setLastRead(1, 3);
  state().setLastRead(2, 255);
  expect(state().recentSurahs).toMatchObject([
    { surahNumber: 2, lastReadAyah: 255 },
    { surahNumber: 1, lastReadAyah: 3 },
  ]);
  state().addBookmark(2, 255);
  expect(state().isBookmarked(2, 255)).toBe(true);
  state().removeBookmark(2, 255);
  expect(state().isBookmarked(2, 255)).toBe(false);
});

test('text can be retrieved and saved even when the recitation endpoint fails', async () => {
  const get = jest.mocked(axios.get);
  get.mockResolvedValueOnce({
    data: {
      data: [
        {
          edition: { identifier: 'quran-uthmani' },
          ayahs: [{ text: 'a', numberInSurah: 1 }],
        },
      ],
    },
  });
  get.mockRejectedValueOnce(new Error('offline'));
  const text = await fetchSurahReaderData(1);
  expect(text.ayahs[0].arabic).toBe('a');
  expect(get).toHaveBeenCalledTimes(1);
  await expect(fetchRecitationUrls(1)).rejects.toThrow('offline');
  const m = createEmptyManifest();
  m.surahs['1'] = {
    textComplete: true,
    audioComplete: false,
    expectedAyahs: 7,
    ayahsWithAudio: 0,
  };
  expect(isSurahFullyOffline(m, 1)).toBe(true);
  expect(countCompleteSurahs(m)).toBe(1);
});

test('a new device without catalog metadata can open all 114 numbered chapters', () => {
  const chapters = cachedCatalog();
  expect(chapters).toHaveLength(114);
  expect(chapters[1]).toMatchObject({ number: 2, numberOfAyahs: 286 });
  expect(matchesSurah(chapters[1], '2:255')).toBe(true);
});
